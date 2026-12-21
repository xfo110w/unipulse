import React, { useState, useEffect } from 'react';
import { 
  Building2, AlertTriangle, 
  Tv, Monitor, Server, Wifi, Network, Activity,
  Zap, TrendingUp, Stethoscope, Edit3, RefreshCw, LayoutGrid
} from 'lucide-react';
import { Building, Device, CustomPin } from '../types';
import { api } from '../api';
import { CampusMap } from './CampusMap';
import { GoogleCampusMap } from './GoogleCampusMap';
import { CoordinatePinModal } from './CoordinatePinModal';

interface CampusViewProps {
  buildings: Building[];
  devices: Device[];
  canEdit?: boolean;
  onCheckDevice: (id: number) => Promise<void> | void;
  onSelectDevice: (device: Device) => void;
  onEditDevice?: (device: Device) => void;
}

export const CampusView: React.FC<CampusViewProps> = ({
  buildings,
  devices,
  canEdit = true,
  onCheckDevice,
  onSelectDevice,
  onEditDevice,
}) => {
  const sortedBuildings = [...buildings].sort((a, b) => {
    const numA = parseInt(a.code, 10) || parseInt(a.name.replace(/\D/g, ''), 10) || a.id;
    const numB = parseInt(b.code, 10) || parseInt(b.name.replace(/\D/g, ''), 10) || b.id;
    return numA - numB;
  });

  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(
    sortedBuildings.length > 0 ? sortedBuildings[0].id : null
  );
  const [viewMode, setViewMode] = useState<'map' | 'google' | 'grid'>('map');
  const [previousMapMode, setPreviousMapMode] = useState<'map' | 'google'>('map');
  const [checkingIds, setCheckingIds] = useState<number[]>([]);
  const [gridSearch, setGridSearch] = useState<string>('');

  // Custom GPS / Map Link Pins state
  const [customPins, setCustomPins] = useState<CustomPin[]>([]);
  const [isCoordModalOpen, setIsCoordModalOpen] = useState(false);
  const [editingCustomPin, setEditingCustomPin] = useState<CustomPin | null>(null);
  const [prefillCoord, setPrefillCoord] = useState<{ lat?: number; lng?: number }>({});
  const [coordDefaultShowOnBlueprint, setCoordDefaultShowOnBlueprint] = useState(false);
  const [previewCoord, setPreviewCoord] = useState<{ lat: number; lng: number; label?: string } | null>(null);
  const [googleFocusTarget, setGoogleFocusTarget] = useState<{ lat: number; lng: number; ts: number } | null>(null);

  useEffect(() => {
    api.getCustomPins()
      .then((pins) => setCustomPins(pins))
      .catch(() => {});
  }, []);

  const handleOpenCoordinateModal = (prefill?: { lat?: number; lng?: number }, fromBlueprint = false) => {
    setEditingCustomPin(null);
    setPrefillCoord(prefill || {});
    setCoordDefaultShowOnBlueprint(fromBlueprint);
    setIsCoordModalOpen(true);
  };

  const handleEditCustomPin = (pin: CustomPin) => {
    setEditingCustomPin(pin);
    setPrefillCoord({});
    setCoordDefaultShowOnBlueprint(pin.show_on_blueprint);
    setIsCoordModalOpen(true);
  };

  const handleDeleteCustomPin = async (pinId: number) => {
    if (!window.confirm('ต้องการลบหมุดพิกัด GPS นี้ใช่หรือไม่?')) return;
    try {
      await api.deleteCustomPin(pinId);
      setCustomPins((prev) => prev.filter((p) => p.id !== pinId));
    } catch (err: any) {
      alert(err.message || 'ลบหมุดไม่สำเร็จ');
    }
  };

  const handleSwitchToMap = () => {
    setPreviousMapMode('map');
    setViewMode('map');
  };

  const handleSwitchToGoogle = () => {
    setPreviousMapMode('google');
    setViewMode('google');
  };

  const handleToggleBuildingList = () => {
    if (viewMode === 'grid') {
      setViewMode(previousMapMode);
    } else {
      setPreviousMapMode(viewMode);
      setViewMode('grid');
    }
  };

  const selectedBuilding = sortedBuildings.find((b) => b.id === selectedBuildingId) || (sortedBuildings.length > 0 ? sortedBuildings[0] : null);

  const getDeviceIcon = (category: string) => {
    switch (category) {
      case 'NETWORK_SWITCH': return <Network className="h-4 w-4 text-emerald-400" />;
      case 'ACCESS_POINT': return <Wifi className="h-4 w-4 text-sky-400" />;
      case 'PROJECTOR': return <Tv className="h-4 w-4 text-sky-400" />;
      case 'PC_LAB': return <Monitor className="h-4 w-4 text-indigo-400" />;
      default: return <Server className="h-4 w-4 text-slate-400" />;
    }
  };

  const handleManualCheck = async (id: number) => {
    setCheckingIds((prev) => [...prev, id]);
    try {
      await onCheckDevice(id);
    } finally {
      setCheckingIds((prev) => prev.filter((x) => x !== id));
    }
  };

  // Building Stats calculation (exclude MAINTENANCE & UNKNOWN from SLA denominator; WARNING is reachable)
  const bDevices = selectedBuilding ? devices.filter((d) => d.building_id === selectedBuilding.id) : [];
  const bOnline = bDevices.filter((d) => d.status === 'ONLINE' || d.status === 'WARNING');
  const bOffline = bDevices.filter((d) => d.status === 'OFFLINE');
  const bMonitored = bDevices.filter((d) => d.status !== 'MAINTENANCE' && d.status !== 'UNKNOWN');
  const bHealthPct = bMonitored.length > 0 ? Math.round((bOnline.length / bMonitored.length) * 100) : 100;

  const validLatencies = bOnline
    .filter((d) => d.response_time_ms !== null && d.response_time_ms !== undefined)
    .map((d) => d.response_time_ms as number);
  const avgLatency = validLatencies.length > 0
    ? (validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length).toFixed(1)
    : null;

  const switchCount = bDevices.filter((d) => d.category === 'NETWORK_SWITCH').length;
  const apCount = bDevices.filter((d) => d.category === 'ACCESS_POINT').length;

  // Render a compact device row
  const renderDeviceRow = (d: Device) => {
    const isChecking = checkingIds.includes(d.id);
    const isDown = d.status === 'OFFLINE';

    return (
      <div
        key={d.id}
        className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
          isDown 
            ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/20 dark:border-rose-500/30' 
            : 'bg-white border-slate-200/90 hover:border-purple-300 shadow-xs dark:bg-slate-900/70 dark:border-slate-800/80 dark:hover:border-slate-700'
        }`}
      >
        <div 
          className="flex items-center space-x-2.5 truncate mr-2 cursor-pointer flex-1"
          onClick={() => onSelectDevice(d)}
          title="คลิกเพื่อดูผลวิเคราะห์และกราฟ"
        >
          <div className="p-1.5 rounded-lg bg-purple-100 text-purple-800 dark:bg-[#251747] dark:text-purple-200 shrink-0">
            {getDeviceIcon(d.category)}
          </div>
          <div className="truncate">
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-900 dark:text-white font-semibold text-xs truncate hover:text-purple-700 dark:hover:text-amber-300">
                {d.name}
              </span>
              {d.brand && (
                <span className="text-slate-500 dark:text-slate-400 text-[10px] hidden sm:inline">
                  ({d.brand})
                </span>
              )}
              {d.asset_number && (
                <span className="font-mono text-purple-800 bg-purple-100 border border-purple-200 dark:text-amber-400 dark:bg-amber-500/10 px-1.5 py-0.2 rounded text-[10px] hidden md:inline">
                  {d.asset_number}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center space-x-2">
              <span>{d.ip_address}</span>
              {d.is_simulation && (
                <span className="text-[10px] font-sans px-1 rounded bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300">
                  จำลอง
                </span>
              )}
              <span>•</span>
              <span className="text-slate-600 dark:text-slate-300">{d.check_type}</span>
              {d.response_time_ms != null && (
                <>
                  <span>•</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{d.response_time_ms}ms</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right action & status controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap flex items-center space-x-1.5 ${
              d.status === 'ONLINE'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30'
                : d.status === 'WARNING'
                ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30'
                : d.status === 'OFFLINE'
                ? 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 animate-pulse ring-1 ring-rose-500/40'
                : 'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
            }`}
          >
            {d.status === 'OFFLINE' ? (
              <>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
                <span>DOWN (ขาดการเชื่อมต่อ)</span>
              </>
            ) : d.status === 'ONLINE' ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                <span>UP (ออนไลน์)</span>
              </>
            ) : (
              <span>{d.status === 'UNKNOWN' ? 'รอตรวจสอบ' : d.status}</span>
            )}
          </span>

          {canEdit && onEditDevice && (
            <button
              onClick={() => onEditDevice(d)}
              className="p-1 rounded-md text-slate-400 hover:text-purple-700 dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="แก้ไขข้อมูลอุปกรณ์"
            >
              <Edit3 className="h-3 w-3" />
            </button>
          )}

          <button
            onClick={() => onSelectDevice(d)}
            className="px-2 py-1 rounded text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-white dark:text-slate-300 dark:border-slate-700 transition flex items-center space-x-1 cursor-pointer"
            title="ดูกราฟและวิเคราะห์ปัญหา"
          >
            <TrendingUp className="h-3 w-3 text-purple-700 dark:text-sky-400" />
            <span className="hidden sm:inline">กราฟ</span>
          </button>

          {canEdit && (
            <button
              onClick={() => handleManualCheck(d.id)}
              disabled={isChecking}
              className={`px-2 py-1 rounded text-[11px] font-medium transition flex items-center space-x-1 cursor-pointer border ${
                isChecking
                  ? 'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-900/60 dark:text-amber-300 dark:border-amber-400/40 cursor-not-allowed'
                  : 'bg-purple-50 hover:bg-purple-700 hover:text-white text-purple-800 border-purple-200 dark:bg-[#241747] dark:hover:bg-purple-700 dark:hover:text-white dark:text-purple-200 dark:border-purple-800/60'
              }`}
              title="ทดสอบ Ping ทันที"
            >
              <RefreshCw className={`h-3 w-3 ${isChecking ? 'animate-spin text-indigo-300' : 'text-emerald-400'}`} />
              <span>{isChecking ? 'Ping...' : 'Ping'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Title & Top Action Bar - BRU Themed */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center space-x-2.5">
            <Building2 className="h-6 w-6 text-purple-700 dark:text-amber-400" />
            <span>ผังอาคารและจุดติดตั้งอุปกรณ์ — มหาวิทยาลัยราชภัฏบุรีรัมย์</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-purple-200/70 mt-1">
            วิทยาเขตหลัก มรภ.บุรีรัมย์ — ตรวจสอบสถานะและคุณภาพสัญญาณเครือข่าย อาคาร 1 ถึง {buildings.length} (รวมหอประชุม, BRU DOME)
          </p>
        </div>

        {/* Top Header Button for Building List (Circled in Red in Image 2) */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleBuildingList}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border shadow-xs transition cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-purple-700 text-white border-purple-600 dark:bg-purple-800 dark:text-amber-300 dark:border-amber-400/50 shadow-md ring-2 ring-purple-400/40'
                : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300 dark:bg-[#1a1233] dark:hover:bg-purple-900/60 dark:text-purple-200 dark:border-purple-900/70'
            }`}
            title={viewMode === 'grid' ? `กลับไปดูแผนที่ (${previousMapMode === 'google' ? 'Google Maps' : 'ผังแม่บทพิมพ์เขียว'})` : "เปิดตารางรายชื่ออาคารทั้งหมด (1-110)"}
          >
            <LayoutGrid className="h-4 w-4 text-purple-600 dark:text-amber-400" />
            <span>รายชื่ออาคาร ({buildings.length})</span>
          </button>
        </div>
      </div>

      {buildings.length === 0 ? (
        <div className="bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 rounded-2xl p-12 text-center">
          <Building2 className="h-12 w-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">กำลังโหลดข้อมูลผังอาคาร 1–{buildings.length}...</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            หากข้อมูลไม่แสดง กรุณารีเฟรชหน้าจอ หรือตรวจสอบการเชื่อมต่อกับเซิร์ฟเวอร์
          </p>
        </div>
      ) : (
        <>
          {/* Interactive Campus Map View (Custom Blueprint with live device pins) */}
          {viewMode === 'map' && (
            <CampusMap
              buildings={sortedBuildings}
              devices={devices}
              customPins={customPins}
              selectedBuildingId={selectedBuilding?.id || null}
              onSelectBuilding={(id) => {
                setSelectedBuildingId(id);
                setTimeout(() => {
                  const el = document.getElementById('building-details-section');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }, 50);
              }}
              onSwitchToGoogleMap={handleSwitchToGoogle}
              onOpenCoordinateModal={canEdit ? () => handleOpenCoordinateModal(undefined, true) : undefined}
              onEditCustomPin={canEdit ? handleEditCustomPin : undefined}
              onDeleteCustomPin={canEdit ? handleDeleteCustomPin : undefined}
            />
          )}

          {/* Google Maps Campus View */}
          {viewMode === 'google' && (
            <GoogleCampusMap
              buildings={sortedBuildings}
              devices={devices}
              customPins={customPins}
              previewCoord={previewCoord}
              focusTarget={googleFocusTarget}
              selectedBuildingId={selectedBuilding?.id || null}
              onSelectBuilding={(id) => {
                setSelectedBuildingId(id);
                setTimeout(() => {
                  const el = document.getElementById('building-details-section');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }, 50);
              }}
              onSwitchToBlueprint={handleSwitchToMap}
              onOpenCoordinateModal={canEdit ? (prefill) => handleOpenCoordinateModal(prefill, false) : undefined}
              onEditCustomPin={canEdit ? handleEditCustomPin : undefined}
              onDeleteCustomPin={canEdit ? handleDeleteCustomPin : undefined}
              onClearPreview={() => setPreviewCoord(null)}
            />
          )}

          {/* Quick Building Selector: Grid of อาคาร 1 ถึง 110 */}
          {viewMode === 'grid' && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs dark:bg-slate-900/60 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-300 flex items-center space-x-1.5 text-xs sm:text-sm">
                    <Building2 className="h-4 w-4 text-purple-700 dark:text-amber-400" />
                    <span>เลือกอาคารสำหรับตรวจดูสถานะสัญญาณ (อาคารทั้งหมด {buildings.length} แห่ง):</span>
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    คลิกเลือกอาคารเพื่อดูรายละเอียดสัญญาณด้านล่าง หรือพิมพ์ค้นหาเลขหรือชื่ออาคาร (คลิกปุ่ม &quot;รายชื่ออาคาร&quot; ด้านบนอีกครั้งเพื่อปิด)
                  </span>
                </div>
              </div>

              {/* Search Bar for 110 Buildings */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={gridSearch}
                  onChange={(e) => setGridSearch(e.target.value)}
                  placeholder={`ค้นหาในอาคาร 1 ถึง ${buildings.length} เช่น 15, ครุศาสตร์, วิทยาศาสตร์, หอพัก, โรงอาหาร...`}
                  className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
                {gridSearch && (
                  <button
                    onClick={() => setGridSearch('')}
                    className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  >
                    ล้างการค้นหา
                  </button>
                )}
              </div>

              {/* Grid of All 110 Buildings */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[460px] overflow-y-auto pr-1">
                {sortedBuildings
                  .filter((b) => {
                    if (!gridSearch.trim()) return true;
                    const q = gridSearch.toLowerCase().trim();
                    const num = String(parseInt(b.code, 10) || parseInt(b.name.replace(/\D/g, ''), 10) || b.id);
                    return b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || num.includes(q) || (b.description || '').toLowerCase().includes(q);
                  })
                  .map((b) => {
                    const isSelected = selectedBuilding?.id === b.id;
                    const devList = devices.filter((d) => d.building_id === b.id);
                    const hasOffline = devList.some((d) => d.status === 'OFFLINE');
                    const num = parseInt(b.code, 10) || parseInt(b.name.replace(/\D/g, ''), 10) || b.id;

                    return (
                      <button
                        key={b.id}
                        onClick={() => {
                          setSelectedBuildingId(b.id);
                          setTimeout(() => {
                            const el = document.getElementById('building-details-section');
                            if (el) {
                              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          }, 50);
                        }}
                        className={`relative p-2.5 rounded-xl border text-left text-xs font-medium transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-gradient-to-r from-purple-700 to-purple-800 border-purple-600 text-amber-200 shadow-md ring-2 ring-purple-400/40 dark:from-purple-800 dark:to-purple-900 dark:text-amber-300 dark:border-amber-400/50'
                            : hasOffline
                            ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/30 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-900/40'
                            : devList.length > 0
                            ? 'bg-slate-50 border-slate-200/90 text-slate-700 hover:border-purple-300 hover:bg-purple-50/40 dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-purple-950/60 dark:hover:border-purple-600/50'
                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:bg-slate-900/50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1 w-full">
                          <span className="font-bold truncate text-[11px] leading-tight">
                            #{num} {b.name}
                          </span>
                          {hasOffline ? (
                            <span className="flex h-2.5 w-2.5 relative shrink-0 mt-0.5" title="มีอุปกรณ์ดับ">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                            </span>
                          ) : devList.length > 0 ? (
                            <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0 mt-0.5" title="อุปกรณ์ออนไลน์" />
                          ) : null}
                        </div>

                        <span className={`text-[10px] mt-1.5 ${isSelected ? 'text-amber-100' : 'text-slate-400'}`}>
                          {devList.length > 0 ? `${devList.length} เครื่อง` : 'ยังไม่มีอุปกรณ์'}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Selected Building Details & Full Signal Report */}
          {selectedBuilding && (
            <div id="building-details-section" className="space-y-5 scroll-mt-6">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-5 shadow-xs dark:bg-[#150e28] dark:border-purple-900/50">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700/50 pb-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selectedBuilding.name}</h2>
                      <span className="text-xs bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-0.5 rounded-full dark:bg-slate-800 dark:text-slate-400 font-mono">
                        Code: {selectedBuilding.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {selectedBuilding.description || 'ภาพรวมระบบสัญญาณเครือข่ายและอุปกรณ์ประจำอาคาร'}
                    </p>
                  </div>
                </div>

                {/* Building Signal Health Stats Overview */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                  {/* Health & Signal SLA */}
                  <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 dark:bg-slate-900/80 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>สุขภาพสัญญาณ (Signal SLA)</span>
                      <Activity className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    </div>
                    <div className="mt-1.5 flex items-baseline space-x-2">
                      <span className={`text-2xl font-bold ${bHealthPct === 100 ? 'text-emerald-600 dark:text-emerald-400' : bHealthPct >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {bHealthPct}%
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        ({bOnline.length}/{bDevices.length} ออนไลน์)
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 mt-2 overflow-hidden">
                      <div 
                        className={`h-full transition-all ${bHealthPct === 100 ? 'bg-emerald-500' : bHealthPct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                        style={{ width: `${bHealthPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Average Latency */}
                  <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 dark:bg-slate-900/80 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>ความหน่วงเฉลี่ย (Avg Latency)</span>
                      <Zap className="h-4 w-4 text-amber-500 dark:text-sky-400" />
                    </div>
                    <div className="mt-1.5 flex items-baseline space-x-1.5">
                      <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                        {avgLatency ? `${avgLatency}` : '—'}
                      </span>
                      <span className="text-xs text-purple-700 dark:text-sky-400 font-medium">{avgLatency ? 'ms' : 'ไม่มีข้อมูล'}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {avgLatency ? 'ความเร็วตอบสนองปกติ' : 'ยังไม่มีผลตรวจสด'}
                    </div>
                  </div>

                  {/* Devices Breakdown */}
                  <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 dark:bg-slate-900/80 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>อุปกรณ์เครือข่าย</span>
                      <Network className="h-4 w-4 text-purple-700 dark:text-indigo-400" />
                    </div>
                    <div className="mt-1.5 flex items-baseline space-x-2">
                      <span className="text-2xl font-bold text-slate-900 dark:text-white">{bDevices.length}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">เครื่อง</span>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                      <span>สวิตช์: {switchCount}</span>
                      <span>•</span>
                      <span>WiFi AP: {apCount}</span>
                    </div>
                  </div>

                  {/* Connection Status */}
                  <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-3.5 dark:bg-slate-900/80 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>สถานะการเชื่อมต่อ</span>
                      <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="mt-1.5 flex items-baseline space-x-2">
                      <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{bOnline.length}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">ออนไลน์</span>
                      {bOffline.length > 0 && (
                        <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold">({bOffline.length} ดับ)</span>
                      )}
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {bOffline.length > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">⚠️ ขัดข้อง {bOffline.length} จุด</span>
                      ) : bDevices.length > 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">✓ สัญญาณเชื่อมต่อครบทุกจุด</span>
                      ) : (
                        <span>ยังไม่มีอุปกรณ์ในอาคารนี้</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Critical Alert within this Building if any offline */}
                {bOffline.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 dark:bg-rose-950/30 dark:border-rose-500/40 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs dark:shadow-md">
                    <div className="flex items-center space-x-2.5">
                      <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 animate-pulse" />
                      <div>
                        <strong className="text-rose-900 dark:text-rose-100 text-sm">
                          ตรวจพบสัญญาณขาดหาย {bOffline.length} จุดใน{selectedBuilding.name}!
                        </strong>
                        <div className="text-rose-700 dark:text-slate-300 mt-0.5">
                          {bOffline.map(d => `${d.name} (${d.ip_address})`).join(', ')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      {bOffline[0] && (
                        <button
                          onClick={() => onSelectDevice(bOffline[0])}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium transition cursor-pointer flex items-center space-x-1.5 shadow"
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          <span>วิเคราะห์สาเหตุ & วิธีแก้</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Devices in this Building */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs dark:bg-slate-900/80 dark:border-slate-800">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center space-x-2">
                      <Network className="h-5 w-5 text-purple-700 dark:text-indigo-400" />
                      <h3 className="font-bold text-slate-900 dark:text-white text-base">
                        อุปกรณ์ประจำ{selectedBuilding.name} ({bDevices.length} เครื่อง)
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {bOnline.length} ออนไลน์ • {bOffline.length} ออฟไลน์
                    </span>
                  </div>

                  {bDevices.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800/80">
                      <Server className="h-10 w-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
                      <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        ยังไม่มีอุปกรณ์ที่ลงทะเบียนใน{selectedBuilding.name}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        คุณสามารถกดปุ่ม "+ เพิ่มอุปกรณ์ใหม่" ในหน้าภาพรวมหรือหน้ารายการอุปกรณ์ แล้วเลือกอาคารนี้ได้ทันที
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {bDevices.map((d) => renderDeviceRow(d))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* GPS / Google Maps Link Coordinate Pin Modal */}
      {isCoordModalOpen && (
        <CoordinatePinModal
          key={editingCustomPin ? `pin-${editingCustomPin.id}` : `new-pin-${prefillCoord.lat ?? ''}-${prefillCoord.lng ?? ''}-${coordDefaultShowOnBlueprint}`}
          isOpen={isCoordModalOpen}
          onClose={() => setIsCoordModalOpen(false)}
          buildings={sortedBuildings}
          editingPin={editingCustomPin}
          initialLat={prefillCoord.lat}
          initialLng={prefillCoord.lng}
          defaultShowOnBlueprint={coordDefaultShowOnBlueprint}
          onPreviewLocation={(coord) => {
            setPreviewCoord(coord);
            setGoogleFocusTarget({ lat: coord.lat, lng: coord.lng, ts: Date.now() });
            setPreviousMapMode('google');
            setViewMode('google');
          }}
          onSaved={(saved, isEdit) => {
            setCustomPins((prev) =>
              isEdit ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]
            );
            setPreviewCoord(null);
            if (viewMode === 'google' || !saved.show_on_blueprint) {
              setGoogleFocusTarget({ lat: saved.lat, lng: saved.lng, ts: Date.now() });
              setPreviousMapMode('google');
              setViewMode('google');
            }
          }}
        />
      )}
    </div>
  );
};
