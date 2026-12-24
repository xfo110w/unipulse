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
  asset_number?: string | null;
  brand?: string | null;
  model_name?: string | null;
  building_id?: number | null;
  room_id?: number | null;
  ip_address: string;
  port?: number | null;
  mac_address?: string | null;
  check_type: 'PING' | 'SNMP' | 'PORT' | 'HTTP' | 'PJLINK' | 'AGENT';
  check_interval: number;
  snmp_community?: string | null;
  snmp_version?: 'v2c' | 'v3' | string | null;
  snmp_username?: string | null;
  snmp_security_level?: 'noAuthNoPriv' | 'authNoPriv' | 'authPriv' | string | null;
  snmp_auth_protocol?: 'SHA' | 'MD5' | string | null;
  snmp_auth_key?: string | null;
  snmp_priv_protocol?: 'AES' | 'DES' | string | null;
  snmp_priv_key?: string | null;
  has_snmp_auth_key?: boolean;
  has_snmp_priv_key?: boolean;
  http_path?: string | null;
  http_expected_code: number;
  status: 'ONLINE' | 'OFFLINE' | 'WARNING' | 'MAINTENANCE' | 'UNKNOWN';
  online_since?: string | null;
  uptime_str?: string | null;
  last_seen?: string | null;
  response_time_ms?: number | null;
  consecutive_failures: number;
  is_active: boolean;
  is_simulation?: boolean;
  description?: string | null;
  telemetry_data?: string | null;
  created_at: string;
  updated_at: string;
  building?: { name: string; code: string } | null;
  room?: Room | null;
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

export interface DeviceImportRow {
  row_number?: number;
  name: string;
  category?: string;
  asset_number?: string | null;
  brand?: string | null;
  model_name?: string | null;
  building_code?: string | null;
  building_id?: number | null;
  ip_address: string;
  port?: number | null;
  check_type?: string;
  check_interval?: number;
  snmp_version?: string | null;
  snmp_community?: string | null;
  snmp_username?: string | null;
  snmp_security_level?: string | null;
  snmp_auth_protocol?: string | null;
  snmp_auth_key?: string | null;
  snmp_priv_protocol?: string | null;
  snmp_priv_key?: string | null;
  status?: string | null;
  is_simulation?: boolean;
  description?: string | null;
}

export interface DeviceImportErrorItem {
  row: number;
  name: string;
  ip_address: string;
  reason: string;
}

export interface DeviceBulkImportResponse {
  total_rows: number;
  created_count: number;
  skipped_count: number;
  failed_count: number;
  errors: DeviceImportErrorItem[];
}

export interface SystemSettingsOverview {
  config_source: string;
  telegram: {
    configured: boolean;
    chat_id: string;
    bot_token_masked: string;
  };
  sso: {
    configured: boolean;
    login_url: string;
    api_key_masked: string;
    verify_ssl: boolean;
    allow_offline_login: boolean;
  };
  security: {
    super_admin_count: number;
    super_admin_users: string[];
    jwt_expire_hours: number;
    jwt_secret_source: string;
    agent_api_key_configured: boolean;
  };
  monitoring: {
    default_check_interval: number;
    alert_consecutive_failures: number;
    ping_timeout: number;
    port_timeout: number;
    http_timeout: number;
  };
}
