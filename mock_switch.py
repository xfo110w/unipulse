#!/usr/bin/env python3
"""
Mock SNMP Switch Simulator (SNMP v2c + Real RFC 3414 SNMP v3 USM)
=================================================================
Simulates a real network switch (e.g. Cisco Catalyst / Aruba Switch)
supporting both SNMP v2c (Community String) and real RFC 3414 SNMP v3 USM
(noAuthNoPriv / authNoPriv / authPriv with SHA/MD5 + AES/DES) on UDP port 161.

Usage:
    python mock_switch.py
    python mock_switch.py --port 1161 --community public --v3-user admin --v3-auth-key AuthPass123 --v3-priv-key PrivPass123
"""

import argparse
import asyncio
import sys
import time
from datetime import datetime

from pysnmp.carrier.asyncio.dgram import udp
from pysnmp.entity import config, engine
from pysnmp.entity.rfc3413 import cmdrsp, context
from pysnmp.hlapi.v3arch.asyncio import (
    usmAesCfb128Protocol,
    usmDESPrivProtocol,
    usmHMACMD5AuthProtocol,
    usmHMACSHAAuthProtocol,
    usmNoAuthProtocol,
    usmNoPrivProtocol,
)
from pysnmp.proto.api import v2c


def format_uptime(sec: float) -> str:
    days = int(sec // 86400)
    hours = int((sec % 86400) // 3600)
    mins = int((sec % 3600) // 60)
    s = int(sec % 60)
    if days > 0:
        return f"{days}d {hours:02d}h {mins:02d}m {s:02d}s"
    return f"{hours:02d}h {mins:02d}m {s:02d}s"


async def run_mock_switch(args: argparse.Namespace) -> None:
    boot_timestamp = time.time() - (args.simulated_days * 86400)

    snmp_engine = engine.SnmpEngine(
        snmpEngineID=v2c.OctetString(hexValue="8000000903000a990132")
    )

    try:
        config.add_transport(
            snmp_engine,
            udp.DOMAIN_NAME,
            udp.UdpAsyncioTransport().open_server_mode((args.host, args.port)),
        )
    except PermissionError:
        print(
            f"[!] Permission denied on port {args.port}. "
            "Try running as Administrator or use a different port (e.g. --port 1161)."
        )
        sys.exit(1)
    except Exception as e:
        print(f"[!] Error binding to {args.host}:{args.port}: {e}")
        sys.exit(1)

    # 1. Configure SNMP v2c community
    config.add_v1_system(snmp_engine, "v2c-area", args.community)
    config.add_vacm_user(
        snmp_engine, 2, "v2c-area", "noAuthNoPriv", (1, 3, 6, 1, 2, 1)
    )

    # 2. Configure Real RFC 3414 SNMP v3 USM User
    sec_level = args.v3_security_level
    auth_proto = usmNoAuthProtocol
    priv_proto = usmNoPrivProtocol
    auth_key = None
    priv_key = None

    if sec_level in ("authNoPriv", "authPriv"):
        auth_proto = (
            usmHMACMD5AuthProtocol
            if args.v3_auth_proto.upper() == "MD5"
            else usmHMACSHAAuthProtocol
        )
        auth_key = args.v3_auth_key

    if sec_level == "authPriv":
        priv_proto = (
            usmDESPrivProtocol
            if args.v3_priv_proto.upper() == "DES"
            else usmAesCfb128Protocol
        )
        priv_key = args.v3_priv_key

    config.add_v3_user(
        snmp_engine,
        args.v3_user,
        authProtocol=auth_proto,
        authKey=auth_key,
        privProtocol=priv_proto,
        privKey=priv_key,
    )
    config.add_vacm_user(
        snmp_engine, 3, args.v3_user, sec_level, (1, 3, 6, 1, 2, 1)
    )

    # 3. Override built-in __SNMPv2-MIB::sysUpTime (1.3.6.1.2.1.1.3.0) with simulated boot offset
    snmp_context = context.SnmpContext(snmp_engine)
    mib_builder = snmp_context.get_mib_instrum().get_mib_builder()
    mib_builder.load_modules("__SNMPv2-MIB")
    (sys_uptime_inst,) = mib_builder.import_symbols("__SNMPv2-MIB", "sysUpTime")

    class DynamicTimeTicks(v2c.TimeTicks):
        def clone(self, value=None, **kwargs):
            if value is None:
                elapsed_sec = max(0.0, time.time() - boot_timestamp)
                value = int(elapsed_sec * 100) & 0xFFFFFFFF
            return super().clone(value, **kwargs)

    sys_uptime_inst.syntax = DynamicTimeTicks(0)

    def _on_request(_engine, _execpoint, variables, _cbctx):
        now_sec = max(0.0, time.time() - boot_timestamp)
        addr = variables.get("transportAddress")
        addr_str = f"{addr[0]}:{addr[1]}" if addr else "unknown"
        sec_model = variables.get("securityModel")
        ver_str = "SNMP v3 (USM)" if sec_model == 3 else "SNMP v2c"
        print(
            f"[{datetime.now().strftime('%H:%M:%S')}] Received {ver_str} request from {addr_str} "
            f"-> Uptime: {format_uptime(now_sec)}"
        )

    snmp_engine.observer.register_observer(_on_request, "rfc3412.receiveMessage:request")
    cmdrsp.GetCommandResponder(snmp_engine, snmp_context)

    print("=" * 66)
    print("  Mock SNMP Network Switch Simulator (v2c + Real RFC 3414 v3 USM)")
    print("=" * 66)
    print("  * Status            : Running (Cisco Catalyst 3850 Switch)")
    print(f"  * Address (Host:Port): {args.host}:{args.port} (UDP)")
    print(f"  * SNMP v2c Community : {args.community}")
    print(f"  * SNMP v3 User       : {args.v3_user} ({sec_level})")
    if sec_level in ("authNoPriv", "authPriv"):
        print(f"  * SNMP v3 Auth       : {args.v3_auth_proto.upper()} / {args.v3_auth_key}")
    if sec_level == "authPriv":
        print(f"  * SNMP v3 Priv       : {args.v3_priv_proto.upper()} / {args.v3_priv_key}")
    print(f"  * Simulated Uptime   : ~{args.simulated_days} days")
    print("=" * 66)
    print("Listening for SNMP requests... (Press Ctrl + C to stop)\n")

    try:
        while True:
            await asyncio.sleep(0.5)
    except (asyncio.CancelledError, KeyboardInterrupt):
        pass
    finally:
        snmp_engine.close_dispatcher()
        print("\n" + "=" * 66)
        print("Mock Switch Stopped (Simulating Switch Power Down / OFFLINE)")
        print("=" * 66)


def main():
    parser = argparse.ArgumentParser(
        description="Mock SNMP Switch Simulator (v2c + Real RFC 3414 v3 USM)"
    )
    parser.add_argument("--host", default="127.0.0.1", help="Binding host IP (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=161, help="UDP port (default: 161)")
    parser.add_argument("--community", default="public", help="SNMP v2c Community (default: public)")
    parser.add_argument("--v3-user", default="admin", help="SNMP v3 USM Username (default: admin)")
    parser.add_argument(
        "--v3-security-level",
        default="authPriv",
        choices=["noAuthNoPriv", "authNoPriv", "authPriv"],
        help="SNMP v3 Security Level (default: authPriv)",
    )
    parser.add_argument("--v3-auth-proto", default="SHA", choices=["SHA", "MD5"], help="SNMP v3 Auth Protocol")
    parser.add_argument("--v3-auth-key", default="AuthPass123", help="SNMP v3 Auth Passphrase (min 8 chars)")
    parser.add_argument("--v3-priv-proto", default="AES", choices=["AES", "DES"], help="SNMP v3 Priv Protocol")
    parser.add_argument("--v3-priv-key", default="PrivPass123", help="SNMP v3 Priv Passphrase (min 8 chars)")
    parser.add_argument("--simulated-days", type=int, default=14, help="Simulated initial uptime in days (default: 14)")
    args = parser.parse_args()

    try:
        asyncio.run(run_mock_switch(args))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
