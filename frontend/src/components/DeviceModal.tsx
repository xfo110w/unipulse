import React, { useState } from 'react';
import { X, Server, Building2, ShieldCheck, Lock, Key, Zap, Loader2 } from 'lucide-react';
import { Device, Building } from '../types';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface DeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (deviceData: Partial<Device> & { auto_ping?: boolean }) => Promise<void> | void;
  device?: Device | null;
  buildings: Building[];
}

export const DeviceModal: React.FC<DeviceModalProps> = ({
  isOpen,
  onClose,
  onSave,
  device,
  buildings,
}) => {
  const [name, setName] = useState(device?.name || '');
  const [category, setCategory] = useState(device?.category || 'NETWORK_SWITCH');
  const [assetNumber, setAssetNumber] = useState(device?.asset_number || '');
  const [brand, setBrand] = useState(device?.brand || '');
  const [modelName, setModelName] = useState(device?.model_name || '');
  const [buildingId, setBuildingId] = useState<number | undefined>(
    device ? (device.building_id ?? undefined) : (buildings.length > 0 ? buildings[0].id : undefined)
  );
  const [ipAddress, setIpAddress] = useState(device?.ip_address || '');
  const [port, setPort] = useState<number | undefined>(device?.port ?? undefined);
  const [checkType, setCheckType] = useState<'PING' | 'SNMP' | 'PORT' | 'HTTP' | 'PJLINK' | 'AGENT'>(
    device?.check_type || 'PING'
  );
  const [snmpVersion, setSnmpVersion] = useState<'v2c' | 'v3'>((device?.snmp_version as 'v2c' | 'v3') || 'v2c');
  const [snmpCommunity, setSnmpCommunity] = useState(device?.snmp_community || 'public');
  const [snmpUsername, setSnmpUsername] = useState(device?.snmp_username || 'admin');
  const [snmpSecurityLevel, setSnmpSecurityLevel] = useState<'noAuthNoPriv' | 'authNoPriv' | 'authPriv'>(
    (device?.snmp_security_level as 'noAuthNoPriv' | 'authNoPriv' | 'authPriv') || 'authPriv'
  );
  const [snmpAuthProtocol, setSnmpAuthProtocol] = useState<'SHA' | 'MD5'>(
    (device?.snmp_auth_protocol as 'SHA' | 'MD5') || 'SHA'
  );
  const [snmpAuthKey, setSnmpAuthKey] = useState('');
  const [snmpPrivProtocol, setSnmpPrivProtocol] = useState<'AES' | 'DES'>(
    (device?.snmp_priv_protocol as 'AES' | 'DES') || 'AES'
  );
  const [snmpPrivKey, setSnmpPrivKey] = useState('');
  const [checkInterval, setCheckInterval] = useState(device?.check_interval || 30);
  const [description, setDescription] = useState(device?.description || '');
  const [status, setStatus] = useState<string>(device?.status || 'UNKNOWN');
  const [isSimulation, setIsSimulation] = useState<boolean>(device?.is_simulation || false);
  const [autoPing, setAutoPing] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const sortedBuildings = [...buildings].sort((a, b) => {
    const numA = parseInt(a.code, 10) || parseInt(a.name.replace(/\D/g, ''), 10) || a.id;
    const numB = parseInt(b.code, 10) || parseInt(b.name.replace(/\D/g, ''), 10) || b.id;
    return numA - numB;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload: Partial<Device> & { auto_ping?: boolean } = {
        name: name.trim(),
        category,
        asset_number: assetNumber.trim() || null,
        brand: brand.trim() || null,
        model_name: modelName.trim() || null,
        building_id: buildingId ?? null,
        ip_address: ipAddress.trim(),
        port: checkType === 'SNMP' && !port ? 161 : (port != null ? Number(port) : null),
        check_type: checkType,
        check_interval: Number(checkInterval),
        snmp_version: checkType === 'SNMP' ? snmpVersion : undefined,
        snmp_community: checkType === 'SNMP' && snmpVersion === 'v2c' ? snmpCommunity : undefined,
        snmp_username: checkType === 'SNMP' && snmpVersion === 'v3' ? snmpUsername : undefined,
        snmp_security_level: checkType === 'SNMP' && snmpVersion === 'v3' ? snmpSecurityLevel : undefined,
        snmp_auth_protocol: checkType === 'SNMP' && snmpVersion === 'v3' && snmpSecurityLevel !== 'noAuthNoPriv' ? snmpAuthProtocol : undefined,
        snmp_priv_protocol: checkType === 'SNMP' && snmpVersion === 'v3' && snmpSecurityLevel === 'authPriv' ? snmpPrivProtocol : undefined,
        description: description.trim() || null,
        status: status as Device['status'],
        is_simulation: isSimulation,
        ...(!device ? { auto_ping: status === 'MAINTENANCE' ? false : autoPing } : {}),
      };

      // Only transmit SNMP v3 keys when non-empty (preserves stored secrets on edit)
      if (checkType === 'SNMP' && snmpVersion === 'v3') {
        if (snmpSecurityLevel !== 'noAuthNoPriv' && snmpAuthKey.trim()) {
          payload.snmp_auth_key = snmpAuthKey.trim();
        }
        if (snmpSecurityLevel === 'authPriv' && snmpPrivKey.trim()) {
          payload.snmp_priv_key = snmpPrivKey.trim();
        }
      }

      await onSave(payload);
    } catch {
      // Error already surfaced by parent handler; keep modal open so user doesn't lose input
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#140e26] border border-slate-200 dark:border-purple-900/60 rounded-2xl max-w-xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-200 dark:border-purple-900/60 shrink-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Server className="h-5 w-5 text-purple-600 dark:text-amber-400" />
            <span>{device ? 'แก้ไขข้อมูลอุปกรณ์ (มรภ.บุรีรัมย์)' : 'ลงทะเบียนอุปกรณ์ใหม่ — มรภ.บุรีรัมย์'}</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-purple-300 dark:hover:text-white dark:hover:bg-purple-900/50 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4 px-6 py-4 flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {/* Device Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              ชื่ออุปกรณ์ (Device Name) *
            </label>
            <input
              type="text"
              required
              placeholder="เช่น Core Switch ชุมสาย MDF หรือ WiFi AP ห้อง 205"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
            />
          </div>

          {/* Asset Number, Brand, Model */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1">
                🏷️ เลขครุภัณฑ์ (Asset No.)
              </label>
              <input
                type="text"
                placeholder="เช่น ศทส.-67-0042"
                value={assetNumber}
                onChange={(e) => setAssetNumber(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-amber-500/40 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ยี่ห้อ (Brand / Vendor)
              </label>
              <input
                type="text"
                placeholder="เช่น Cisco, Aruba, Ruijie"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                รุ่น (Model)
              </label>
              <input
                type="text"
                placeholder="เช่น Catalyst 2960-X, AP-515"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              />
            </div>
          </div>

          {/* Category & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                หมวดหมู่อุปกรณ์ (Category) *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400 font-medium"
              >
                <option value="NETWORK_SWITCH">⚡ สวิตช์เครือข่าย (Network Switch / Router)</option>
                <option value="ACCESS_POINT">📶 อุปกรณ์กระจายสัญญาณไวไฟ (WiFi Access Point)</option>
                <option value="SERVER">🖥️ เซิร์ฟเวอร์ (Server / Data Center)</option>
                <option value="OTHER">📦 อุปกรณ์อื่นๆ (Other)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                สถานะตั้งต้น (Initial Status)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              >
                {device ? (
                  <>
                    <option value="ONLINE">ONLINE (เปิดใช้งาน)</option>
                    {device.status !== 'ONLINE' && device.status !== 'MAINTENANCE' && (
                      <option value={device.status}>
                        {device.status === 'UNKNOWN' ? 'รอตรวจสอบ (UNKNOWN)' : device.status}
                      </option>
                    )}
                  </>
                ) : (
                  <option value="UNKNOWN">เปิดใช้งาน (พร้อมตรวจสอบ)</option>
                )}
                <option value="MAINTENANCE">MAINTENANCE (พักตรวจชั่วคราว)</option>
              </select>
            </div>
          </div>

          {/* Building Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1.5">
              <Building2 className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
              <span>อาคารที่ติดตั้ง (Building)</span>
            </label>
            <select
              value={buildingId || ''}
              onChange={(e) => setBuildingId(e.target.value ? Number(e.target.value) : undefined)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
            >
              <option value="">-- ไม่ระบุอาคาร (Unassigned) --</option>
              {sortedBuildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Security & Simulation Mode Selector */}
          <div className="p-3.5 rounded-xl border border-purple-200 dark:border-purple-800/80 bg-purple-50/60 dark:bg-purple-950/25">
            <label className="flex items-start space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isSimulation}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsSimulation(checked);
                  if (checked && (!ipAddress || ipAddress === '')) {
                    setIpAddress('127.0.0.1');
                  }
                }}
                className="mt-0.5 rounded text-purple-600 focus:ring-purple-500 h-4 w-4 cursor-pointer"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center space-x-1.5">
                  <span>🧪 ใช้อุปกรณ์จำลองสำหรับทดสอบ (Simulator / Mock Device)</span>
                </span>
                <p className="text-[11px] text-purple-700/80 dark:text-purple-300/70 leading-relaxed">
                  ติ๊กเลือกหากกำลังทดสอบด้วยสคริปต์ <code className="bg-purple-100 dark:bg-purple-900/60 px-1 py-0.5 rounded font-mono text-[10px]">mock_switch.py</code> หรือ <code className="bg-purple-100 dark:bg-purple-900/60 px-1 py-0.5 rounded font-mono text-[10px]">mock_devices.py</code> บนเครื่องนี้ (127.0.0.1)
                </p>
              </div>
            </label>
          </div>

          {/* IP Address & Port */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                IP Address หรือ Hostname *
              </label>
              <input
                type="text"
                required
                placeholder={isSimulation ? "127.0.0.1" : "เช่น 10.153.1.50, 192.168.1.1 หรือ 8.8.8.8"}
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              />
              <p className="text-[11px] mt-1">
                {isSimulation ? (
                  <span className="text-purple-700 dark:text-purple-300 font-medium">
                    💡 โหมดจำลอง: อนุญาต Loopback 127.0.0.1 สำหรับรันสคริปต์ตัวจำลอง
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    💡 รองรับ IP Address หรือ Hostname ได้ทุกวงเครือข่าย (เช่น 10.153.x.x, 192.168.x.x หรือ Public IP)
                  </span>
                )}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Port (ตัวเลือกเสริม)
              </label>
              <input
                type="number"
                placeholder="เช่น 4352, 80"
                value={port || ''}
                onChange={(e) => setPort(e.target.value ? Number(e.target.value) : undefined)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-mono focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              />
            </div>
          </div>

          {/* Check Type & Interval */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                วิธีการตรวจจับสถานะ (Check Type) *
              </label>
              <select
                value={checkType}
                onChange={(e) => {
                  const val = e.target.value as Device['check_type'];
                  setCheckType(val);
                  if (val === 'SNMP' && !port) setPort(161);
                  else if (val === 'PJLINK' && !port) setPort(4352);
                  else if (val === 'PING' && (port === 161 || port === 4352)) setPort(undefined);
                }}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              >
                <option value="PING">ICMP Ping (ตรวจว่าเปิด/ดับ ด้วยความเร็วสูง)</option>
                <option value="SNMP">SNMP (v2c / v3) Check (สำหรับ Switch/Router/AP พอร์ต 161 ดึง Uptime)</option>
                <option value="PJLINK">PJLink Protocol (มาตรฐานโปรเจกเตอร์ Epson/Panasonic พอร์ต 4352)</option>
                <option value="PORT">TCP Port Check (ตรวจสอบว่าเปิดพอร์ตหรือไม่)</option>
                <option value="HTTP">HTTP/HTTPS Endpoint Check (เว็บเซิร์ฟเวอร์/API)</option>
                <option value="AGENT">Agent Telemetry Heartbeat (ใช้สคริปต์ส่งค่า CPU/RAM)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ความถี่ในการตรวจสอบ (วินาที)
              </label>
              <input
                type="number"
                min="10"
                max="3600"
                value={checkInterval}
                onChange={(e) => setCheckInterval(Number(e.target.value))}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
              />
            </div>
          </div>

          {/* SNMP Settings (Shown if SNMP is selected) */}
          {checkType === 'SNMP' && (
            <div className="bg-sky-50/70 dark:bg-slate-800/70 border border-sky-200 dark:border-sky-500/30 rounded-xl p-3.5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-sky-700 dark:text-sky-400 font-bold text-xs">
                  <span>📡 การตั้งค่า SNMP Monitoring (Network Switch / Router / AP)</span>
                </div>
                {/* Version Selector (v2c vs v3) */}
                <div className="flex items-center p-0.5 bg-slate-200/80 dark:bg-slate-900 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setSnmpVersion('v2c')}
                    className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                      snmpVersion === 'v2c'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    SNMP v2c
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnmpVersion('v3')}
                    className={`px-2.5 py-1 rounded-md transition cursor-pointer flex items-center space-x-1 ${
                      snmpVersion === 'v3'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    <span>SNMP v3 (USM)</span>
                  </button>
                </div>
              </div>

              {/* Version 2c Fields */}
              {snmpVersion === 'v2c' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        SNMP Community String *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="เช่น public หรือ monitor_read"
                        value={snmpCommunity}
                        onChange={(e) => setSnmpCommunity(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        SNMP Port (UDP)
                      </label>
                      <input
                        type="number"
                        placeholder="161"
                        value={port ?? ''}
                        onChange={(e) => setPort(e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    💡 SNMP v2c: ใช้ Community String ในการขอข้อมูล Uptime (OID 1.3.6.1.2.1.1.3.0) เหมาะสำหรับอุปกรณ์เครือข่ายทั่วไป
                  </p>
                </div>
              ) : (
                /* Version 3 Fields (USM: User-based Security Model) */
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      ระดับความปลอดภัย (Security Level) *
                    </label>
                    <select
                      value={snmpSecurityLevel}
                      onChange={(e) => setSnmpSecurityLevel(e.target.value as any)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:border-emerald-500"
                    >
                      <option value="authPriv">authPriv (ยืนยันตัวตน + เข้ารหัสข้อมูลด้วย AES) ★ แนะนำสูงสุด</option>
                      <option value="authNoPriv">authNoPriv (ยืนยันตัวตนด้วยรหัสผ่าน ไม่เข้ารหัสเนื้อหาแพ็กเก็ต)</option>
                      <option value="noAuthNoPriv">noAuthNoPriv (ระบุชื่อผู้ใช้เท่านั้น ไม่ตรวจสอบรหัสผ่าน)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Username (ผู้ใช้ SNMPv3) *
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        name="snmp_v3_username"
                        placeholder="เช่น admin, noc_snmp"
                        value={snmpUsername}
                        onChange={(e) => setSnmpUsername(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        SNMP Port (UDP)
                      </label>
                      <input
                        type="number"
                        autoComplete="off"
                        name="snmp_v3_port"
                        placeholder="161"
                        value={port ?? ''}
                        onChange={(e) => setPort(e.target.value ? Number(e.target.value) : undefined)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Auth Configuration */}
                  {snmpSecurityLevel !== 'noAuthNoPriv' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-sky-100 dark:border-slate-700/60">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1">
                          <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Auth Protocol (โปรโตคอลยืนยันตัวตน)</span>
                        </label>
                        <select
                          value={snmpAuthProtocol}
                          onChange={(e) => setSnmpAuthProtocol(e.target.value as any)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:border-emerald-500"
                        >
                          <option value="SHA">SHA-1 (มาตรฐาน)</option>
                          <option value="MD5">MD5</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1">
                          <Key className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Auth Password / Key *</span>
                        </label>
                        <input
                          type="password"
                          autoComplete="new-password"
                          name="snmp_v3_auth_key"
                          required={!device && !isSimulation}
                          minLength={8}
                          placeholder={
                            device?.has_snmp_auth_key
                              ? '•••••••• (บันทึกไว้แล้ว — เว้นว่างหากไม่เปลี่ยน)'
                              : 'รหัสผ่านยืนยันตัวตนอย่างน้อย 8 ตัวอักษร (Auth Passphrase)'
                          }
                          value={snmpAuthKey}
                          onChange={(e) => setSnmpAuthKey(e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Privacy / Encryption Configuration */}
                  {snmpSecurityLevel === 'authPriv' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-sky-100 dark:border-slate-700/60">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1">
                          <ShieldCheck className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                          <span>Privacy Protocol (การเข้ารหัสข้อมูล)</span>
                        </label>
                        <select
                          value={snmpPrivProtocol}
                          onChange={(e) => setSnmpPrivProtocol(e.target.value as any)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:border-emerald-500"
                        >
                          <option value="AES">AES-128 (มาตรฐานความปลอดภัยสูง)</option>
                          <option value="DES">DES (รุ่นเก่า)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center space-x-1">
                          <Key className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                          <span>Privacy Password / Key *</span>
                        </label>
                        <input
                          type="password"
                          autoComplete="new-password"
                          name="snmp_v3_priv_key"
                          required={!device && !isSimulation}
                          minLength={8}
                          placeholder={
                            device?.has_snmp_priv_key
                              ? '•••••••• (บันทึกไว้แล้ว — เว้นว่างหากไม่เปลี่ยน)'
                              : 'รหัสผ่านเข้ารหัสข้อมูลอย่างน้อย 8 ตัวอักษร (Priv Key)'
                          }
                          value={snmpPrivKey}
                          onChange={(e) => setSnmpPrivKey(e.target.value)}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start space-x-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                    <span>
                      <strong>ความปลอดภัยระดับองค์กร (RFC 3414):</strong> SNMP v3 ใช้ User-based Security Model (USM) ข้อมูลและรหัสผ่านจะถูกเข้ารหัสแบบ End-to-End ป้องกันการดักจับข้อมูล (Sniffing) ผ่านสายแลนได้อย่างสมบูรณ์
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              คำอธิบาย / รหัสครุภัณฑ์ / วันหมดประกัน (Description)
            </label>
            <textarea
              rows={2}
              placeholder="เช่น หมายเลขครุภัณฑ์: คพ.66-0042, วันหมดประกัน: ม.ค. 2028, ผู้ดูแล: นายสมชาย"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
            />
          </div>

          {/* Auto-Ping on Create Checkbox */}
          {!device && status !== 'MAINTENANCE' && (
            <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/25">
              <label className="flex items-start space-x-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPing}
                  onChange={(e) => setAutoPing(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center space-x-1.5">
                    <Zap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Ping / ตรวจสอบสถานะอัตโนมัติทันทีหลังเพิ่มอุปกรณ์</span>
                  </span>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/75 leading-relaxed">
                    {autoPing
                      ? 'ระบบจะทดสอบ Ping / ตรวจสถานะให้ทันทีหลังกดลงทะเบียน (ไม่ต้องกดปุ่ม Ping เอง)'
                      : 'โหมดเพิ่มแล้ว Ping เอง: บันทึกอุปกรณ์ไว้ในสถานะ "รอตรวจสอบ" เพื่อรอให้คุณกดปุ่ม Ping ทดสอบด้วยตนเอง'}
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-purple-900/50">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 dark:bg-[#1b1233] dark:hover:bg-[#281a4b] dark:text-purple-200 text-sm dark:border-purple-900/50 transition cursor-pointer disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-70 text-amber-200 border border-amber-400/50 text-sm font-semibold shadow-md dark:shadow-purple-950/40 transition cursor-pointer flex items-center space-x-2"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
              <span>
                {isSubmitting
                  ? !device && autoPing && status !== 'MAINTENANCE'
                    ? 'กำลังบันทึกและ Ping...'
                    : 'กำลังบันทึก...'
                  : device
                  ? 'บันทึกการแก้ไข'
                  : 'ลงทะเบียนอุปกรณ์'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
