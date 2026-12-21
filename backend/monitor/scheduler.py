import asyncio
import json
import logging
import time
from datetime import datetime, timedelta
from typing import Dict, Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import delete, desc, select
from sqlalchemy.orm import selectinload

from backend.database import AsyncSessionLocal
from backend.models import Device, HealthLog, Incident
from backend.monitor.checker import check_device_health
from backend.alerts.telegram_notify import dispatch_device_alert
from backend.config import settings

logger = logging.getLogger("unipulse.scheduler")
scheduler = AsyncIOScheduler()

# Semaphore to control concurrency
CONCURRENCY_LIMIT = 30
semaphore = asyncio.Semaphore(CONCURRENCY_LIMIT)

# Per-device scheduling state (monotonic seconds)
_last_device_check: Dict[int, float] = {}
_in_flight_devices: set[int] = set()
_last_log_cleanup: float = 0.0
_LOG_CLEANUP_INTERVAL_SEC = 3600.0


def format_uptime_duration(seconds: float) -> str:
    duration = max(0, int(seconds))
    days = duration // 86400
    hours = (duration % 86400) // 3600
    mins = (duration % 3600) // 60
    secs = duration % 60
    if days > 0:
        return f"{days}d {hours}h {mins}m"
    if hours > 0:
        return f"{hours}h {mins}m {secs}s"
    return f"{mins}m {secs}s"


async def process_device_check(device_id: int):
    _last_device_check[device_id] = time.monotonic()
    _in_flight_devices.add(device_id)
    pending_alert: Optional[dict] = None
    result_payload: Optional[dict] = None

    try:
        async with semaphore:
            async with AsyncSessionLocal() as session:
                # Query device with relationships
                stmt = (
                    select(Device)
                    .options(selectinload(Device.building), selectinload(Device.room))
                    .where(Device.id == device_id, Device.is_active == True)
                )
                result = await session.execute(stmt)
                device = result.scalar_one_or_none()
                if not device or device.status == "MAINTENANCE":
                    return None

                prev_status = device.status
                is_online, latency, msg, is_warning, telemetry = await check_device_health(device)
                now = datetime.utcnow()
                
                # Format location string for notifications
                b_name = device.building.name if device.building else "ไม่ระบุอาคาร"
                r_name = device.room.name if device.room else "ไม่ระบุห้อง"
                location_str = f"{b_name} - {r_name}"

                if is_online:
                    new_status = "WARNING" if is_warning else "ONLINE"
                    device.status = new_status
                    device.last_seen = now
                    device.response_time_ms = latency
                    device.consecutive_failures = 0

                    # Track Online Since & Uptime String
                    if not device.online_since or prev_status == "OFFLINE":
                        device.online_since = now

                    telemetry_has_uptime = False
                    if telemetry:
                        device.telemetry_data = json.dumps(telemetry)
                        if "uptime_formatted" in telemetry and telemetry["uptime_formatted"]:
                            device.uptime_str = telemetry["uptime_formatted"]
                            telemetry_has_uptime = True

                    # Always recalculate uptime from online_since for non-telemetry checks
                    if not telemetry_has_uptime and device.online_since:
                        device.uptime_str = format_uptime_duration((now - device.online_since).total_seconds())

                    # If device was previously OFFLINE, handle recovery!
                    if prev_status == "OFFLINE":
                        logger.info(f"Device {device.name} RECOVERED!")
                        # Find all open/acknowledged incidents for this device
                        inc_stmt = (
                            select(Incident)
                            .where(Incident.device_id == device.id, Incident.status.in_(["OPEN", "ACKNOWLEDGED"]))
                            .order_by(desc(Incident.started_at))
                        )
                        inc_res = await session.execute(inc_stmt)
                        open_incidents = inc_res.scalars().all()
                        latest_incident_id = None
                        if open_incidents:
                            latest_incident_id = open_incidents[0].id
                            for inc in open_incidents:
                                inc.status = "RESOLVED"
                                inc.resolved_at = now
                                inc.resolution_note = "ระบบตรวจพบการตอบสนองตามปกติ (Auto-recovered)"

                        latency_text = f"{latency:.1f}ms" if latency is not None else "N/A"
                        pending_alert = {
                            "event_type": "RECOVERED",
                            "device_name": device.name,
                            "ip_address": device.ip_address,
                            "location_str": location_str,
                            "category": device.category,
                            "reason": f"ออนไลน์ปกติ Latency: {latency_text}",
                            "incident_id": latest_incident_id,
                        }
                else:
                    device.consecutive_failures += 1
                    if device.consecutive_failures >= settings.ALERT_CONSECUTIVE_FAILURES:
                        device.status = "OFFLINE"
                        device.response_time_ms = None
                        device.uptime_str = None
                        device.online_since = None

                        # If transitioning to OFFLINE, trigger incident & alert
                        if prev_status != "OFFLINE":
                            logger.warning(f"Device {device.name} is now OFFLINE!")
                            
                            # Prevent duplicate open incidents for the same device
                            existing_inc_stmt = (
                                select(Incident)
                                .where(Incident.device_id == device.id, Incident.status.in_(["OPEN", "ACKNOWLEDGED"]))
                            )
                            existing_res = await session.execute(existing_inc_stmt)
                            existing_inc = existing_res.scalars().first()
                            
                            if not existing_inc:
                                new_incident = Incident(
                                    device_id=device.id,
                                    title=f"อุปกรณ์ {device.name} ไม่ตอบสนอง ({device.check_type})",
                                    status="OPEN",
                                    severity="CRITICAL",
                                    started_at=now
                                )
                                session.add(new_incident)
                                await session.flush() # get ID
                                inc_id = new_incident.id
                            else:
                                inc_id = existing_inc.id

                            pending_alert = {
                                "event_type": "OFFLINE",
                                "device_name": device.name,
                                "ip_address": device.ip_address,
                                "location_str": location_str,
                                "category": device.category,
                                "reason": msg,
                                "incident_id": inc_id,
                            }

                # Record HealthLog
                log_entry = HealthLog(
                    device_id=device.id,
                    status=device.status,
                    response_time_ms=latency,
                    message=msg,
                    timestamp=now
                )
                session.add(log_entry)
                await session.commit()

                result_payload = {
                    "id": device.id,
                    "status": device.status,
                    "response_time_ms": device.response_time_ms,
                    "last_seen": device.last_seen,
                    "uptime_str": device.uptime_str,
                    "message": msg
                }

        # Dispatch external alert ONLY after database transaction has committed
        if pending_alert:
            asyncio.create_task(dispatch_device_alert(**pending_alert))

        return result_payload
    finally:
        _in_flight_devices.discard(device_id)


async def run_monitoring_cycle():
    """
    Main scheduler tick called every 5 seconds; checks only devices whose
    configured check_interval has elapsed.
    """
    global _last_log_cleanup
    try:
        async with AsyncSessionLocal() as session:
            stmt = select(Device.id, Device.check_interval).where(
                Device.is_active == True,
                Device.status != "MAINTENANCE",
            )
            res = await session.execute(stmt)
            rows = res.all()

        now_mono = time.monotonic()
        active_ids = {row[0] for row in rows}
        # Prune deleted/inactive devices from tracker
        for tracked_id in list(_last_device_check.keys()):
            if tracked_id not in active_ids:
                _last_device_check.pop(tracked_id, None)

        due_device_ids = []
        for dev_id, interval in rows:
            if dev_id in _in_flight_devices:
                continue
            effective_interval = max(5, int(interval or settings.DEFAULT_CHECK_INTERVAL))
            last_run = _last_device_check.get(dev_id)
            if last_run is None or (now_mono - last_run) >= effective_interval:
                due_device_ids.append(dev_id)

        if due_device_ids:
            tasks = [process_device_check(d_id) for d_id in due_device_ids]
            await asyncio.gather(*tasks, return_exceptions=True)

        # Cleanup old logs at most once per hour (keep last 7 days)
        if now_mono - _last_log_cleanup >= _LOG_CLEANUP_INTERVAL_SEC:
            _last_log_cleanup = now_mono
            cutoff = datetime.utcnow() - timedelta(days=7)
            async with AsyncSessionLocal() as session:
                del_stmt = delete(HealthLog).where(HealthLog.timestamp < cutoff)
                await session.execute(del_stmt)
                await session.commit()

    except Exception as e:
        logger.error(f"Error during monitoring cycle: {e}")


def start_scheduler():
    if not scheduler.running:
        tick_seconds = min(5, max(1, settings.DEFAULT_CHECK_INTERVAL))
        scheduler.add_job(
            run_monitoring_cycle,
            "interval",
            seconds=tick_seconds,
            id="device_monitoring_job",
            replace_existing=True,
            max_instances=1,
            coalesce=True,
        )
        scheduler.start()
        logger.info(
            f"Campus Equipment & Infrastructure Monitoring scheduler started. "
            f"Tick: {tick_seconds}s (default device interval: {settings.DEFAULT_CHECK_INTERVAL}s)"
        )


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Campus Equipment & Infrastructure Monitoring scheduler stopped.")
