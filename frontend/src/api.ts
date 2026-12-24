import type {
  DashboardStats,
  Device,
  Building,
  Room,
  Incident,
  HealthLog,
  BuildingPin,
  CustomPin,
  AuthorizedUser,
  CurrentUser,
  UserRole,
  DeviceImportRow,
  DeviceBulkImportResponse,
  SystemSettingsOverview,
} from './types';

const BASE_URL = '/api/v1';

export function getAuthToken(): string | null {
  return sessionStorage.getItem('unipulse_token') || localStorage.getItem('unipulse_token');
}

function extractApiError(data: any, fallback: string): string {
  const detail = data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item: any) => {
        if (typeof item === 'string') return item;
        const field = Array.isArray(item?.loc) ? item.loc.slice(1).join('.') : '';
        const msg = item?.msg || JSON.stringify(item);
        return field ? `${field}: ${msg}` : msg;
      })
      .join('; ');
  }
  return fallback;
}

async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('unipulse:unauthorized'));
  }
  return res;
}

export const api = {
  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    const res = await authFetch(`${BASE_URL}/stats/dashboard`);
    if (!res.ok) throw new Error('Failed to fetch dashboard stats');
    return res.json();
  },

  // Devices
  async getDevices(params?: { category?: string; status?: string; search?: string; building_id?: number; room_id?: number }): Promise<Device[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    if (params?.building_id) query.append('building_id', params.building_id.toString());
    if (params?.room_id) query.append('room_id', params.room_id.toString());

    const res = await authFetch(`${BASE_URL}/devices?${query.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch devices');
    return res.json();
  },

  async getDevice(id: number): Promise<Device> {
    const res = await authFetch(`${BASE_URL}/devices/${id}`);
    if (!res.ok) throw new Error('Failed to fetch device');
    return res.json();
  },

  async createDevice(device: Partial<Device> & { auto_ping?: boolean }): Promise<Device> {
    const res = await authFetch(`${BASE_URL}/devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(device),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractApiError(err, 'ไม่สามารถบันทึกอุปกรณ์ได้'));
    }
    return res.json();
  },

  async updateDevice(id: number, device: Partial<Device>): Promise<Device> {
    const res = await authFetch(`${BASE_URL}/devices/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(device),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(extractApiError(err, 'ไม่สามารถอัปเดตอุปกรณ์ได้'));
    }
    return res.json();
  },

  async deleteDevice(id: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/devices/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to delete device');
    }
  },

  async bulkImportDevices(
    devices: DeviceImportRow[],
    skipDuplicates = true
  ): Promise<DeviceBulkImportResponse> {
    const res = await authFetch(`${BASE_URL}/devices/bulk-import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ devices, skip_duplicates: skipDuplicates }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(extractApiError(data, 'ไม่สามารถนำเข้าข้อมูลอุปกรณ์ได้'));
    }
    return data;
  },

  async checkDeviceNow(id: number): Promise<{ status: string; response_time_ms: number; message: string }> {
    const res = await authFetch(`${BASE_URL}/devices/${id}/check`, { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to trigger check');
    }
    return res.json();
  },

  async getDeviceLogs(id: number, limit = 50): Promise<HealthLog[]> {
    const res = await authFetch(`${BASE_URL}/devices/${id}/logs?limit=${limit}`);
    if (!res.ok) throw new Error('Failed to fetch device logs');
    return res.json();
  },

  async getDeviceIncidents(id: number): Promise<Incident[]> {
    const res = await authFetch(`${BASE_URL}/devices/${id}/incidents`);
    if (!res.ok) throw new Error('Failed to fetch device incidents');
    return res.json();
  },

  // Locations
  async getBuildings(): Promise<Building[]> {
    const res = await authFetch(`${BASE_URL}/locations/buildings`);
    if (!res.ok) throw new Error('Failed to fetch buildings');
    return res.json();
  },

  async createBuilding(data: { name: string; code: string; description?: string }): Promise<Building> {
    const res = await authFetch(`${BASE_URL}/locations/buildings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to create building');
    }
    return res.json();
  },

  async deleteBuilding(id: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/locations/buildings/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete building');
  },

  async getRooms(building_id?: number): Promise<Room[]> {
    const query = building_id ? `?building_id=${building_id}` : '';
    const res = await authFetch(`${BASE_URL}/locations/rooms${query}`);
    if (!res.ok) throw new Error('Failed to fetch rooms');
    return res.json();
  },

  async createRoom(data: { building_id: number; name: string; floor: number; type?: string; responsible_person?: string; responsible_contact?: string }): Promise<Room> {
    const res = await authFetch(`${BASE_URL}/locations/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to create room');
    }
    return res.json();
  },

  async deleteRoom(id: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/locations/rooms/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete room');
  },

  // Incidents
  async getIncidents(status?: string): Promise<Incident[]> {
    const query = status ? `?status=${status}` : '';
    const res = await authFetch(`${BASE_URL}/incidents${query}`);
    if (!res.ok) throw new Error('Failed to fetch incidents');
    return res.json();
  },

  async acknowledgeIncident(id: number, acknowledged_by: string): Promise<Incident> {
    const res = await authFetch(`${BASE_URL}/incidents/${id}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acknowledged_by }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to acknowledge incident');
    }
    return res.json();
  },

  async resolveIncident(id: number, resolution_note: string): Promise<Incident> {
    const res = await authFetch(`${BASE_URL}/incidents/${id}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolution_note }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to resolve incident');
    }
    return res.json();
  },

  // Settings
  async getNotificationSettings(): Promise<{
    channel: string;
    telegram_configured: boolean;
    telegram_chat_id: string;
    telegram_bot_token_masked: string;
    config_source: string;
  }> {
    const res = await authFetch(`${BASE_URL}/settings/notifications`);
    if (!res.ok) throw new Error('Failed to fetch notification settings');
    return res.json();
  },

  async testNotification(): Promise<{ status: string; message: string }> {
    const res = await authFetch(`${BASE_URL}/settings/test-notification`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(extractApiError(data, 'Test notification failed'));
    return data;
  },

  async getSystemSettingsOverview(): Promise<SystemSettingsOverview> {
    const res = await authFetch(`${BASE_URL}/settings/system-overview`);
    if (!res.ok) throw new Error('Failed to fetch system settings overview');
    return res.json();
  },

  async testSsoConnection(): Promise<{ status: string; http_status: number; latency_ms: number; message: string }> {
    const res = await authFetch(`${BASE_URL}/settings/test-sso`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(extractApiError(data, 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ BRU SSO ได้'));
    return data;
  },

  // Building Pins (Google Maps custom pinning)
  async getBuildingPins(): Promise<BuildingPin[]> {
    const res = await authFetch(`${BASE_URL}/locations/building-pins`);
    if (!res.ok) throw new Error('Failed to fetch building pins');
    return res.json();
  },

  async saveBuildingPin(pin: { building_id: number; lat: number; lng: number }): Promise<BuildingPin> {
    const res = await authFetch(`${BASE_URL}/locations/building-pins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pin),
    });
    if (!res.ok) throw new Error('Failed to save building pin');
    return res.json();
  },

  async deleteBuildingPin(buildingId: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/locations/building-pins/${buildingId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete building pin');
  },

  // Custom GPS / Map Link Pins
  async resolveMapLink(input_text: string): Promise<{ lat: number; lng: number; resolved_url?: string; source_type: string }> {
    const res = await authFetch(`${BASE_URL}/locations/resolve-map-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input_text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'ไม่สามารถแกะพิกัดจากลิงก์นี้ได้');
    return data;
  },

  async getCustomPins(): Promise<CustomPin[]> {
    const res = await authFetch(`${BASE_URL}/locations/custom-pins`);
    if (!res.ok) throw new Error('Failed to fetch custom pins');
    return res.json();
  },

  async createCustomPin(pin: {
    name: string;
    note?: string;
    lat: number;
    lng: number;
    building_id?: number | null;
    show_on_blueprint: boolean;
    blueprint_x?: number | null;
    blueprint_y?: number | null;
  }): Promise<CustomPin> {
    const res = await authFetch(`${BASE_URL}/locations/custom-pins`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pin),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'ไม่สามารถบันทึกหมุดพิกัดได้');
    return data;
  },

  async updateCustomPin(
    id: number,
    pin: Partial<{
      name: string;
      note: string | null;
      lat: number;
      lng: number;
      building_id: number | null;
      show_on_blueprint: boolean;
      blueprint_x: number | null;
      blueprint_y: number | null;
    }>
  ): Promise<CustomPin> {
    const res = await authFetch(`${BASE_URL}/locations/custom-pins/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pin),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'ไม่สามารถอัปเดตหมุดพิกัดได้');
    return data;
  },

  async deleteCustomPin(id: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/locations/custom-pins/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('ไม่สามารถลบหมุดพิกัดได้');
  },

  // BRU SSO Authentication & Super Admin User Management
  async login(
    username: string,
    password: string
  ): Promise<{ success: boolean; message: string; username: string; sso_username?: string; role?: UserRole; token?: string; data?: any }> {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบชื่อผู้ใช้หรือรหัสผ่าน');
    }
    return data;
  },

  async getMe(): Promise<CurrentUser> {
    const res = await authFetch(`${BASE_URL}/auth/me`);
    if (!res.ok) throw new Error('Session invalid');
    return res.json();
  },

  async getUsers(): Promise<AuthorizedUser[]> {
    const res = await authFetch(`${BASE_URL}/auth/users`);
    const data = await res.json().catch(() => []);
    if (!res.ok) throw new Error((data as any).detail || 'ไม่สามารถโหลดรายชื่อผู้มีสิทธิ์ได้');
    return data;
  },

  async createUser(payload: {
    username: string;
    display_name?: string;
    role: UserRole;
    note?: string;
    is_active?: boolean;
  }): Promise<AuthorizedUser> {
    const res = await authFetch(`${BASE_URL}/auth/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'ไม่สามารถเพิ่มผู้มีสิทธิ์เข้าระบบได้');
    return data;
  },

  async updateUser(
    id: number,
    payload: Partial<{
      display_name: string | null;
      role: UserRole;
      note: string | null;
      is_active: boolean;
    }>
  ): Promise<AuthorizedUser> {
    const res = await authFetch(`${BASE_URL}/auth/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'ไม่สามารถอัปเดตสิทธิ์ผู้ใช้ได้');
    return data;
  },

  async deleteUser(id: number): Promise<void> {
    const res = await authFetch(`${BASE_URL}/auth/users/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || 'ไม่สามารถลบผู้ใช้งานได้');
    }
  },
};
