#!/usr/bin/env python3
"""
Campus Equipment & Infrastructure Monitoring - Lab PC & IoT Telemetry Agent
===========================================================================
Install this lightweight script on university computer lab workstations or IoT nodes
to report live health metrics (CPU, RAM, Disk, Uptime) back to the server.

Usage:
    python lab_pc_agent.py --server http://<SERVER_IP>:8000 --device-id 6 --interval 30
"""

import sys
import os
import time
import argparse
import platform
import json
import urllib.request
import urllib.error

_PSUTIL_WARNED = False

def get_system_stats():
    global _PSUTIL_WARNED
    stats = {
        "hostname": platform.node(),
        "platform": platform.platform(),
        "cpu_percent": None,
        "memory_percent": None,
        "disk_percent": None,
        "uptime_seconds": None
    }
    
    # Try using psutil if installed, otherwise fallback to OS metrics
    try:
        import psutil
        stats["cpu_percent"] = psutil.cpu_percent(interval=1.0)
        stats["memory_percent"] = psutil.virtual_memory().percent
        stats["disk_percent"] = psutil.disk_usage("/" if os.name != "nt" else "C:\\").percent
        stats["uptime_seconds"] = int(time.time() - psutil.boot_time())
    except ImportError:
        if not _PSUTIL_WARNED:
            print("[!] psutil not installed — sending heartbeat without CPU/RAM/Disk metrics (install via: pip install psutil)")
            _PSUTIL_WARNED = True
        if os.name != "nt":
            # Fallback Linux /proc
            try:
                with open("/proc/uptime", "r") as f:
                    stats["uptime_seconds"] = int(float(f.readline().split()[0]))
            except Exception:
                pass
                
    return stats

def send_heartbeat(server_url: str, device_id: int, stats: dict, api_key: str = ""):
    endpoint = f"{server_url.rstrip('/')}/api/v1/devices/{device_id}/telemetry"
    payload = json.dumps({
        "cpu_percent": stats.get("cpu_percent"),
        "memory_percent": stats.get("memory_percent"),
        "disk_percent": stats.get("disk_percent"),
        "uptime_seconds": stats.get("uptime_seconds"),
        "extra": {
            "hostname": stats.get("hostname"),
            "platform": stats.get("platform")
        }
    }).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "UniPulse-Agent/1.0",
    }
    if api_key:
        headers["X-Agent-Key"] = api_key
    
    req = urllib.request.Request(
        endpoint,
        data=payload,
        headers=headers,
    )
    
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            if response.status == 200:
                cpu_txt = f"{stats['cpu_percent']}%" if stats['cpu_percent'] is not None else "N/A"
                ram_txt = f"{stats['memory_percent']}%" if stats['memory_percent'] is not None else "N/A"
                print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Heartbeat sent OK (CPU: {cpu_txt}, RAM: {ram_txt})")
                return True
    except urllib.error.URLError as e:
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Error sending heartbeat: {e}")
        return False
    except Exception as e:
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Unexpected error: {e}")
        return False

def main():
    parser = argparse.ArgumentParser(description="Campus Equipment & Infrastructure Monitoring - Lab PC Agent")
    parser.add_argument("--server", default="http://localhost:8000", help="Server URL (e.g. http://10.0.0.1:8000)")
    parser.add_argument("--device-id", type=int, required=True, help="Registered Device ID")
    parser.add_argument("--interval", type=int, default=30, help="Heartbeat interval in seconds (default: 30)")
    parser.add_argument("--api-key", default=os.getenv("AGENT_API_KEY", ""), help="Optional X-Agent-Key (or set AGENT_API_KEY env)")
    args = parser.parse_args()

    print(f"==================================================")
    print(f"  Campus Monitor Agent v1.0.0 (Device #{args.device_id})")
    print(f"  Reporting to: {args.server}")
    print(f"  Interval: {args.interval}s | Auth Key: {'Configured' if args.api_key else 'None'}")
    print(f"==================================================")

    while True:
        cycle_start = time.monotonic()
        stats = get_system_stats()
        send_heartbeat(args.server, args.device_id, stats, api_key=args.api_key)
        elapsed = time.monotonic() - cycle_start
        time.sleep(max(1.0, args.interval - elapsed))

if __name__ == "__main__":
    main()
