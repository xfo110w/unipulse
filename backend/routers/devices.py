import asyncio
import json
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.alerts.telegram_notify import dispatch_device_alert
from backend.auth_utils import require_admin, require_viewer, verify_agent_access
from backend.database import get_db
from backend.models import Device, HealthLog, Building, Room, Incident
from backend.schemas import (
    DeviceCreate, DeviceUpdate, DeviceRead, HealthLogRead, TelemetryPush, IncidentRead
)
from backend.monitor.scheduler import format_uptime_duration, process_device_check
from backend.security import validate_device_ip

router = APIRouter(prefix="/api/v1/devices", tags=["Devices"])

@router.get("", response_model=List[DeviceRead])
async def list_devices(
    building_id: Optional[int] = Query(None),
    room_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _=Depends(require_viewer),
):
    stmt = (
        select(Device)
        .options(selectinload(Device.building), selectinload(Device.room))
        .order_by(Device.id.desc())
    )
    if building_id:
        stmt = stmt.where(Device.building_id == building_id)
    if room_id:
        stmt = stmt.where(Device.room_id == room_id)
    if category:
        stmt = stmt.where(Device.category == category)
    if status:
        stmt = stmt.where(Device.status == status)
    if search:
        search_pattern = f"%{search}%"
        stmt = stmt.where(
            (Device.name.ilike(search_pattern)) | 
            (Device.ip_address.ilike(search_pattern)) |
            (Device.asset_number.ilike(search_pattern)) |
            (Device.brand.ilike(search_pattern)) |
            (Device.model_name.ilike(search_pattern)) |
            (Device.description.ilike(search_pattern))
        )
        
    result = await db.execute(stmt)
    return result.scalars().all()

@router.post("", response_model=DeviceRead, status_code=status.HTTP_201_CREATED)
async def create_device(payload: DeviceCreate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    # 🛡️ Validate IP against SSRF & campus subnet rules
    is_valid, err_msg = validate_device_ip(payload.ip_address, payload.is_simulation)
    if not is_valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err_msg)

    device_data = payload.model_dump()
    auto_ping = device_data.pop("auto_ping", True)
    device = Device(**device_data)
    db.add(device)
    await db.commit()
    await db.refresh(device)

    # Run immediate health check before returning if auto_ping is enabled
    if auto_ping and device.is_active and device.status != "MAINTENANCE":
        await process_device_check(device.id)

    # Reload with relations and latest check status (bypass session identity map cache)
    stmt = (
        select(Device)
        .options(selectinload(Device.building), selectinload(Device.room))
        .where(Device.id == device.id)
        .execution_options(populate_existing=True)
    )
    res = await db.execute(stmt)
    return res.scalar_one()

@router.get("/{device_id}", response_model=DeviceRead)
async def get_device(device_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    stmt = (
        select(Device)
        .options(selectinload(Device.building), selectinload(Device.room))
        .where(Device.id == device_id)
    )
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    return device

@router.put("/{device_id}", response_model=DeviceRead)
async def update_device(device_id: int, payload: DeviceUpdate, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(Device).where(Device.id == device_id)
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
        
    # 🛡️ Validate IP if IP or simulation mode is being updated
    target_ip = payload.ip_address if payload.ip_address is not None else device.ip_address
    target_sim = payload.is_simulation if payload.is_simulation is not None else device.is_simulation
    if payload.ip_address is not None or payload.is_simulation is not None:
        is_valid, err_msg = validate_device_ip(target_ip, target_sim)
        if not is_valid:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err_msg)

    update_data = payload.model_dump(exclude_unset=True)
    prev_building_id = device.building_id
    for key, value in update_data.items():
        # Preserve existing SNMP v3 secrets if omitted/empty during edit
        if key in ("snmp_auth_key", "snmp_priv_key") and (value is None or (isinstance(value, str) and not value.strip())):
            continue
        setattr(device, key, value)

    # Clear stale room reference if building changed and room_id wasn't explicitly set
    if "building_id" in update_data and update_data["building_id"] != prev_building_id and "room_id" not in update_data:
        device.room_id = None
        
    device.updated_at = datetime.utcnow()
    await db.commit()
    
    # Reload with relations
    stmt = select(Device).options(selectinload(Device.building), selectinload(Device.room)).where(Device.id == device.id)
    res = await db.execute(stmt)
    return res.scalar_one()

@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(device_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_admin)):
    stmt = select(Device).where(Device.id == device_id)
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    await db.delete(device)
    await db.commit()
    return None

@router.post("/{device_id}/check")
async def trigger_manual_check(device_id: int, _=Depends(require_admin)):
    """Triggers an immediate health check on this specific device."""
    res = await process_device_check(device_id)
    if not res:
        raise HTTPException(status_code=404, detail="Device not found")
        
    return {
        "message": "Check executed successfully",
        "status": res["status"],
        "response_time_ms": res["response_time_ms"],
        "last_seen": res["last_seen"],
        "uptime_str": res.get("uptime_str")
    }

@router.post("/{device_id}/telemetry")
async def push_telemetry(device_id: int, telemetry: TelemetryPush, db: AsyncSession = Depends(get_db), _=Depends(verify_agent_access)):
    """API for PC Lab or IoT Agents to report CPU, RAM, Disk, Temperature, and heartbeat."""
    stmt = (
        select(Device)
        .options(selectinload(Device.building), selectinload(Device.room))
        .where(Device.id == device_id)
    )
    result = await db.execute(stmt)
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
        
    now = datetime.utcnow()
    prev_status = device.status
    device.status = "ONLINE"
    device.last_seen = now
    device.consecutive_failures = 0
    device.telemetry_data = json.dumps(telemetry.model_dump())
    device.response_time_ms = 1.0 # agent is directly connected

    if not device.online_since or prev_status == "OFFLINE":
        device.online_since = now

    if telemetry.uptime_seconds is not None and telemetry.uptime_seconds >= 0:
        device.uptime_str = format_uptime_duration(telemetry.uptime_seconds)
    elif device.online_since:
        device.uptime_str = format_uptime_duration((now - device.online_since).total_seconds())

    pending_alert = None
    if prev_status == "OFFLINE":
        inc_stmt = (
            select(Incident)
            .where(Incident.device_id == device.id, Incident.status.in_(["OPEN", "ACKNOWLEDGED"]))
            .order_by(desc(Incident.started_at))
        )
        open_incidents = (await db.execute(inc_stmt)).scalars().all()
        latest_incident_id = open_incidents[0].id if open_incidents else None
        for inc in open_incidents:
            inc.status = "RESOLVED"
            inc.resolved_at = now
            inc.resolution_note = "ได้รับสัญญาณ Agent Heartbeat กลับมาเป็นปกติแล้ว (Auto-recovered)"

        b_name = device.building.name if device.building else "ไม่ระบุอาคาร"
        r_name = device.room.name if device.room else "ไม่ระบุห้อง"
        pending_alert = {
            "event_type": "RECOVERED",
            "device_name": device.name,
            "ip_address": device.ip_address,
            "location_str": f"{b_name} - {r_name}",
            "category": device.category,
            "reason": "ได้รับ Agent Telemetry Heartbeat กลับมาปกติแล้ว",
            "incident_id": latest_incident_id,
        }

    cpu_txt = f"{telemetry.cpu_percent}%" if telemetry.cpu_percent is not None else "N/A"
    ram_txt = f"{telemetry.memory_percent}%" if telemetry.memory_percent is not None else "N/A"
    
    # Record health log
    log = HealthLog(
        device_id=device.id,
        status="ONLINE",
        response_time_ms=1.0,
        message=f"Agent Telemetry: CPU {cpu_txt}, RAM {ram_txt}",
        timestamp=now
    )
    db.add(log)
    await db.commit()

    if pending_alert:
        asyncio.create_task(dispatch_device_alert(**pending_alert))

    return {"status": "ok", "message": "Telemetry received"}

@router.get("/{device_id}/logs", response_model=List[HealthLogRead])
async def get_device_logs(device_id: int, limit: int = Query(50, le=200), db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    stmt = (
        select(HealthLog)
        .where(HealthLog.device_id == device_id)
        .order_by(desc(HealthLog.timestamp))
        .limit(limit)
    )
    res = await db.execute(stmt)
    return res.scalars().all()

@router.get("/{device_id}/incidents", response_model=List[IncidentRead])
async def get_device_incidents(device_id: int, db: AsyncSession = Depends(get_db), _=Depends(require_viewer)):
    """Fetch downtime incidents specifically for this device."""
    stmt = (
        select(Incident)
        .options(
            selectinload(Incident.device).selectinload(Device.building),
            selectinload(Incident.device).selectinload(Device.room)
        )
        .where(Incident.device_id == device_id)
        .order_by(desc(Incident.started_at))
    )
    res = await db.execute(stmt)
    return res.scalars().all()

