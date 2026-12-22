import { Building, Device, DeviceImportRow } from '../types';
import { formatThaiDateTime } from './date';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvCell(val: string | number | null | undefined, preventFormula = true): string {
  if (val == null) return '""';
  let str = String(val);
  if (preventFormula && FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(csvText: string, filename: string): void {
  const blob = new Blob(['\uFEFF' + csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports filtered devices to an Excel-friendly UTF-8 CSV (Thai local time, sorted by ID ascending,
 * complete asset & SNMP details, protected against Excel formula injection).
 */
export function exportDevicesToCsv(devices: Device[]): void {
  const sorted = [...devices].sort((a, b) => a.id - b.id);

  const headers = [
    'ID',
    'Device Name',
    'Category',
    'Asset Number',
    'Brand',
    'Model',
    'Building Code',
    'Building',
    'IP Address',
    'Port',
    'Check Type',
    'SNMP Mode',
    'Check Interval (s)',
    'Status',
    'Uptime',
    'Latency (ms)',
    'Last Seen (TH)',
    'Description',
  ].join(',');

  const rows = sorted.map((d) => {
    const snmpMode =
      d.check_type === 'SNMP'
        ? d.snmp_version === 'v3'
          ? `v3 (${d.snmp_security_level || 'authPriv'})`
          : 'v2c'
        : '';

    const statusLabel =
      d.status === 'ONLINE'
        ? 'UP'
        : d.status === 'OFFLINE'
        ? 'DOWN'
        : d.status;

    const lastSeenThai = d.last_seen ? formatThaiDateTime(d.last_seen) : '';

    return [
      d.id,
      csvCell(d.name),
      csvCell(d.category),
      csvCell(d.asset_number),
      csvCell(d.brand),
      csvCell(d.model_name),
      csvCell(d.building?.code),
      csvCell(d.building?.name),
      csvCell(d.ip_address),
      d.port ?? '',
      csvCell(d.check_type),
      csvCell(snmpMode),
      d.check_interval ?? 30,
      csvCell(statusLabel),
      csvCell(d.uptime_str),
      d.response_time_ms != null ? d.response_time_ms : '',
      csvCell(lastSeenThai),
      csvCell(d.description),
    ].join(',');
  });

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerCsvDownload([headers, ...rows].join('\r\n'), `campus_devices_export_${dateTag}.csv`);
}

/**
 * Downloads a ready-to-fill CSV template with Thai/English examples for bulk importing devices.
 */
export function downloadDevicesCsvTemplate(): void {
  const headers = [
    'name',
    'category',
    'asset_number',
    'brand',
    'model_name',
    'building_code',
    'ip_address',
    'port',
    'check_type',
    'check_interval',
    'snmp_version',
    'snmp_community',
    'snmp_username',
    'snmp_security_level',
    'snmp_auth_protocol',
    'snmp_auth_key',
    'snmp_priv_protocol',
    'snmp_priv_key',
    'description',
  ].join(',');

  const examples = [
    [
      csvCell('Core Switch ชั้น 1 (MDF)', false),
      csvCell('NETWORK_SWITCH', false),
      csvCell('ศทส.-68-0001', false),
      csvCell('Cisco', false),
      csvCell('Catalyst 2960-X', false),
      csvCell('15', false),
      csvCell('10.153.15.1', false),
      161,
      csvCell('SNMP', false),
      30,
      csvCell('v2c', false),
      csvCell('public', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('สวิตช์หลักประจำอาคาร 15 ชั้น 1', false),
    ].join(','),
    [
      csvCell('Distribution Switch ตึก 17 (SNMPv3)', false),
      csvCell('NETWORK_SWITCH', false),
      csvCell('ศทส.-68-0002', false),
      csvCell('Aruba', false),
      csvCell('CX 6100', false),
      csvCell('17', false),
      csvCell('10.153.17.1', false),
      161,
      csvCell('SNMP', false),
      30,
      csvCell('v3', false),
      csvCell('', false),
      csvCell('admin', false),
      csvCell('authPriv', false),
      csvCell('SHA', false),
      csvCell('AuthPass123', false),
      csvCell('AES', false),
      csvCell('PrivPass123', false),
      csvCell('ใช้ SNMP v3 USM เข้ารหัส AES-128', false),
    ].join(','),
    [
      csvCell('WiFi AP ห้องบรรยาย 101', false),
      csvCell('ACCESS_POINT', false),
      csvCell('ศทส.-68-0101', false),
      csvCell('Ruijie', false),
      csvCell('RG-RAP2260', false),
      csvCell('1', false),
      csvCell('10.153.1.20', false),
      '',
      csvCell('PING', false),
      30,
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('', false),
      csvCell('WiFi ประจำอาคาร 1 สถาบันวิจัยและพัฒนา', false),
    ].join(','),
  ];

  triggerCsvDownload([headers, ...examples].join('\r\n'), 'campus_devices_import_template.csv');
}

/**
 * RFC 4180 CSV parser supporting UTF-8 BOM, quoted values, escaped quotes (""),
 * and commas/newlines inside quotes.
 */
export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== '')) {
    rows.push(row);
  }
  return rows;
}

const HEADER_ALIASES: Record<string, keyof DeviceImportRow | 'snmp_mode'> = {
  name: 'name',
  'device name': 'name',
  devicename: 'name',
  'ชื่ออุปกรณ์': 'name',
  category: 'category',
  'หมวดหมู่': 'category',
  asset_number: 'asset_number',
  'asset number': 'asset_number',
  assetnumber: 'asset_number',
  'เลขครุภัณฑ์': 'asset_number',
  brand: 'brand',
  vendor: 'brand',
  'ยี่ห้อ': 'brand',
  model_name: 'model_name',
  model: 'model_name',
  'รุ่น': 'model_name',
  building_code: 'building_code',
  'building code': 'building_code',
  buildingcode: 'building_code',
  'รหัสอาคาร': 'building_code',
  building_id: 'building_id',
  ip_address: 'ip_address',
  'ip address': 'ip_address',
  ip: 'ip_address',
  host: 'ip_address',
  port: 'port',
  'พอร์ต': 'port',
  check_type: 'check_type',
  'check type': 'check_type',
  checktype: 'check_type',
  check_interval: 'check_interval',
  'check interval': 'check_interval',
  'check interval (s)': 'check_interval',
  interval: 'check_interval',
  snmp_version: 'snmp_version',
  'snmp version': 'snmp_version',
  'snmp mode': 'snmp_mode',
  snmp_community: 'snmp_community',
  community: 'snmp_community',
  snmp_username: 'snmp_username',
  snmp_security_level: 'snmp_security_level',
  snmp_auth_protocol: 'snmp_auth_protocol',
  snmp_auth_key: 'snmp_auth_key',
  snmp_priv_protocol: 'snmp_priv_protocol',
  snmp_priv_key: 'snmp_priv_key',
  status: 'status',
  description: 'description',
  note: 'description',
  'หมายเหตุ': 'description',
  'คำอธิบาย': 'description',
};

const VALID_CHECK_TYPES = new Set(['PING', 'SNMP', 'PORT', 'HTTP', 'PJLINK', 'AGENT']);
const VALID_CATEGORIES = new Set([
  'NETWORK_SWITCH',
  'ACCESS_POINT',
  'SERVER',
  'PROJECTOR',
  'PC_LAB',
  'AUDIO_DSP',
  'UPS',
  'IOT_SENSOR',
  'OTHER',
]);

function isValidHostOrIp(value: string): boolean {
  const s = value.trim();
  if (!s) return false;
  // IPv4 check
  if (/^\d+(\.\d+)+$/.test(s)) {
    const parts = s.split('.');
    if (parts.length !== 4) return false;
    return parts.every((p) => {
      const n = Number(p);
      return /^\d{1,3}$/.test(p) && n >= 0 && n <= 255;
    });
  }
  // IPv6 check (contains :)
  if (s.includes(':')) {
    return /^[0-9a-fA-F:]+$/.test(s);
  }
  // Hostname / domain
  return /^[a-zA-Z0-9]([a-zA-Z0-9\-.]*[a-zA-Z0-9])?$/.test(s);
}

export interface ParsedImportPreviewRow {
  rowNumber: number;
  data: DeviceImportRow;
  buildingLabel: string;
  validationStatus: 'valid' | 'duplicate' | 'error';
  message: string;
}

export function parseDevicesCsvForPreview(
  csvText: string,
  buildings: Building[],
  existingDevices: Device[]
): { rows: ParsedImportPreviewRow[]; headerError?: string } {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      rows: [],
      headerError: 'ไม่พบข้อมูลแถวอุปกรณ์ในไฟล์ CSV (ต้องมีอย่างน้อย 1 แถวหัวตาราง และ 1 แถวข้อมูล)',
    };
  }

  const rawHeaders = matrix[0].map((h) => h.trim().toLowerCase());
  const mappedHeaders = rawHeaders.map((h) => HEADER_ALIASES[h] || null);

  if (!mappedHeaders.includes('name') || !mappedHeaders.includes('ip_address')) {
    return {
      rows: [],
      headerError:
        'หัวคอลัมน์ในไฟล์ CSV ไม่ครบถ้วน (ต้องมีคอลัมน์ "name" / "Device Name" และ "ip_address" / "IP Address")',
    };
  }

  const buildingByCode = new Map<string, Building>();
  const buildingById = new Map<number, Building>();
  buildings.forEach((b) => {
    buildingByCode.set(b.code.trim().toLowerCase(), b);
    buildingById.set(b.id, b);
  });

  const existingKeys = new Set<string>(
    existingDevices.map((d) => `${d.ip_address.trim().toLowerCase()}|${d.port ?? ''}`)
  );
  const seenInFile = new Set<string>();

  const previewRows: ParsedImportPreviewRow[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i];
    const rowNumber = i + 1;
    const rawObj: Record<string, string> = {};
    mappedHeaders.forEach((field, colIdx) => {
      if (field && colIdx < line.length) {
        const val = (line[colIdx] ?? '').trim();
        if (val !== '') {
          rawObj[field] = val;
        }
      }
    });

    const name = rawObj.name || '';
    const ipAddress = rawObj.ip_address || '';
    const rawCategory = (rawObj.category || 'NETWORK_SWITCH').toUpperCase();
    const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'OTHER';
    const checkType = (rawObj.check_type || 'PING').toUpperCase();

    let port: number | null = null;
    let portError = '';
    if (rawObj.port) {
      const parsedPort = Number(rawObj.port);
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        portError = `พอร์ต '${rawObj.port}' ไม่ถูกต้อง (1–65535)`;
      } else {
        port = parsedPort;
      }
    } else if (checkType === 'SNMP') {
      port = 161;
    }

    let checkInterval = 30;
    if (rawObj.check_interval) {
      const parsedInterval = Number(rawObj.check_interval);
      if (Number.isFinite(parsedInterval)) {
        checkInterval = Math.max(5, Math.min(3600, Math.round(parsedInterval)));
      }
    }

    let snmpVersion = (rawObj.snmp_version || '').toLowerCase();
    let snmpSecurityLevel = rawObj.snmp_security_level || 'authPriv';
    if (!snmpVersion && rawObj.snmp_mode) {
      if (rawObj.snmp_mode.toLowerCase().startsWith('v3')) {
        snmpVersion = 'v3';
        const secMatch = rawObj.snmp_mode.match(/\(([^)]+)\)/);
        if (secMatch) snmpSecurityLevel = secMatch[1];
      } else if (rawObj.snmp_mode.toLowerCase().startsWith('v2c')) {
        snmpVersion = 'v2c';
      }
    }
    if (!snmpVersion) snmpVersion = 'v2c';

    // Resolve building from building_code or building_id
    let resolvedBuilding: Building | undefined;
    let buildingError = '';
    if (rawObj.building_code) {
      resolvedBuilding = buildingByCode.get(rawObj.building_code.toLowerCase());
      if (!resolvedBuilding) {
        buildingError = `ไม่พบรหัสอาคาร '${rawObj.building_code}'`;
      }
    } else if (rawObj.building_id) {
      const bid = Number(rawObj.building_id);
      if (Number.isInteger(bid)) {
        resolvedBuilding = buildingById.get(bid);
      }
    }

    const rowData: DeviceImportRow = {
      row_number: rowNumber,
      name,
      category,
      asset_number: rawObj.asset_number || null,
      brand: rawObj.brand || null,
      model_name: rawObj.model_name || null,
      building_code: rawObj.building_code || resolvedBuilding?.code || null,
      building_id: resolvedBuilding?.id ?? null,
      ip_address: ipAddress,
      port,
      check_type: checkType,
      check_interval: checkInterval,
      snmp_version: snmpVersion,
      snmp_community: rawObj.snmp_community || 'public',
      snmp_username: rawObj.snmp_username || null,
      snmp_security_level: snmpSecurityLevel,
      snmp_auth_protocol: rawObj.snmp_auth_protocol || 'SHA',
      snmp_auth_key: rawObj.snmp_auth_key || null,
      snmp_priv_protocol: rawObj.snmp_priv_protocol || 'AES',
      snmp_priv_key: rawObj.snmp_priv_key || null,
      status: rawObj.status?.toUpperCase() === 'MAINTENANCE' ? 'MAINTENANCE' : 'UNKNOWN',
      is_simulation: false,
      description: rawObj.description || null,
    };

    let snmpV3Error = '';
    if (checkType === 'SNMP' && snmpVersion === 'v3') {
      if (!rowData.snmp_username) {
        snmpV3Error = 'SNMP v3 ต้องระบุ snmp_username';
      } else if (
        (snmpSecurityLevel === 'authNoPriv' || snmpSecurityLevel === 'authPriv') &&
        (!rowData.snmp_auth_key || rowData.snmp_auth_key.length < 8)
      ) {
        snmpV3Error = `SNMP v3 (${snmpSecurityLevel}) ต้องระบุ snmp_auth_key อย่างน้อย 8 ตัวอักษร`;
      } else if (
        snmpSecurityLevel === 'authPriv' &&
        (!rowData.snmp_priv_key || rowData.snmp_priv_key.length < 8)
      ) {
        snmpV3Error = 'SNMP v3 (authPriv) ต้องระบุ snmp_priv_key อย่างน้อย 8 ตัวอักษร';
      }
    }

    const dupKey = `${ipAddress.toLowerCase()}|${port ?? ''}`;
    let validationStatus: 'valid' | 'duplicate' | 'error' = 'valid';
    let message = 'พร้อมนำเข้า';

    if (!name) {
      validationStatus = 'error';
      message = 'ไม่มีชื่ออุปกรณ์';
    } else if (!isValidHostOrIp(ipAddress)) {
      validationStatus = 'error';
      message = `IP/Hostname ไม่ถูกต้อง ('${ipAddress}')`;
    } else if (!VALID_CHECK_TYPES.has(checkType)) {
      validationStatus = 'error';
      message = `วิธีตรวจ '${checkType}' ไม่รองรับ`;
    } else if (portError) {
      validationStatus = 'error';
      message = portError;
    } else if (buildingError) {
      validationStatus = 'error';
      message = buildingError;
    } else if (snmpV3Error) {
      validationStatus = 'error';
      message = snmpV3Error;
    } else if (existingKeys.has(dupKey)) {
      validationStatus = 'duplicate';
      message = 'ซ้ำกับอุปกรณ์ในระบบ';
    } else if (seenInFile.has(dupKey)) {
      validationStatus = 'duplicate';
      message = 'ซ้ำกับแถวก่อนหน้าในไฟล์';
    } else {
      seenInFile.add(dupKey);
    }

    previewRows.push({
      rowNumber,
      data: rowData,
      buildingLabel: resolvedBuilding
        ? `#${resolvedBuilding.code} ${resolvedBuilding.name}`
        : rawObj.building_code
        ? `#${rawObj.building_code} (ไม่พบ)`
        : '— ไม่ระบุอาคาร',
      validationStatus,
      message,
    });
  }

  return { rows: previewRows };
}
