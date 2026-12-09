export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'VIEWER';

export interface AuthorizedUser {
  id: number;
  username: string;
  display_name?: string | null;
  role: UserRole | string;
  note?: string | null;
  is_active: boolean;
  added_by?: string | null;
  is_env_super_admin: boolean;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurrentUser {
  username: string;
  display_name: string;
  role: UserRole;
  is_env_super_admin: boolean;
}

export interface Room {
  id: number;
  building_id: number;
  name: string;
  floor: number;
  type: string;
  responsible_person?: string;
  responsible_contact?: string;
  created_at: string;
}

export interface Building {
  id: number;
  name: string;
  code: string;
  description?: string;
  created_at: string;
  rooms: Room[];
}

export interface BuildingPin {
  building_id: number;
  lat: number;
  lng: number;
  updated_at?: string;
}

export interface CustomPin {
  id: number;
  name: string;
  note?: string | null;
  lat: number;
  lng: number;
  building_id?: number | null;
  show_on_blueprint: boolean;
  blueprint_x?: number | null;
  blueprint_y?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Device {
  id: number;
  name: string;
  category: string;
  asset_number?: string;
  brand?: string;
  model_name?: string;
  building_id?: number;
  room_id?: number;
  ip_address: string;
  port?: number;
  mac_address?: string;
  check_type: 'PING' | 'SNMP' | 'PORT' | 'HTTP' | 'PJLINK' | 'AGENT';
  check_interval: number;
  snmp_community?: string;
  snmp_version?: 'v2c' | 'v3' | string;
  snmp_username?: string;
  snmp_security_level?: 'noAuthNoPriv' | 'authNoPriv' | 'authPriv' | string;
  snmp_auth_protocol?: 'SHA' | 'MD5' | string;
  snmp_auth_key?: string;
  snmp_priv_protocol?: 'AES' | 'DES' | string;
  snmp_priv_key?: string;
  http_path?: string;
  http_expected_code: number;
  status: 'ONLINE' | 'OFFLINE' | 'WARNING' | 'MAINTENANCE' | 'UNKNOWN';
  online_since?: string;
  uptime_str?: string;
  last_seen?: string;
  response_time_ms?: number;
  consecutive_failures: number;
  is_active: boolean;
  is_simulation?: boolean;
  description?: string;
  telemetry_data?: string;
  created_at: string;
  updated_at: string;
  building?: { name: string; code: string };
  room?: Room;
}

export interface HealthLog {
  id: number;
  device_id: number;
  status: string;
  response_time_ms?: number;
  message?: string;
  timestamp: string;
}

export interface Incident {
  id: number;
  device_id: number;
  title: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  started_at: string;
  acknowledged_at?: string;
  acknowledged_by?: string;
  resolved_at?: string;
  resolution_note?: string;
  device?: Device;
}

export interface CategoryCount {
  category: string;
  total: number;
  online: number;
  offline: number;
}

export interface DashboardStats {
  total_devices: number;
  online_count: number;
  offline_count: number;
  warning_count: number;
  maintenance_count: number;
  system_health_percentage: number;
  open_incidents_count: number;
  categories: CategoryCount[];
}
