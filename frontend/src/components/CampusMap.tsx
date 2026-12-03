import React, { useState } from 'react';
import {
  MapPin, Info, Globe, ZoomIn, ZoomOut, RotateCcw,
  Navigation, ExternalLink, Edit3, Trash2, X
} from 'lucide-react';
import { Building, Device, CustomPin } from '../types';
import { CAMPUS_MAP_PINS, CampusMapPin } from '../data/campusMapPins';

export { CAMPUS_MAP_PINS };
export type { CampusMapPin };

// Primary lookup table (first occurrence per building ID) kept for reference compatibility
export const BUILDING_COORDINATES: Record<number, { x: number; y: number; label?: string }> =
  CAMPUS_MAP_PINS.reduce((acc, pin) => {
    if (!acc[pin.buildingId]) {
      acc[pin.buildingId] = { x: pin.x, y: pin.y, label: `อาคาร ${pin.buildingId}` };
    }
    return acc;
  }, {} as Record<number, { x: number; y: number; label?: string }>);

interface CampusMapProps {
  buildings: Building[];
  devices?: Device[];
  customPins?: CustomPin[];
  selectedBuildingId: number | null;
  onSelectBuilding?: (buildingId: number) => void;
  onSwitchToGoogleMap?: () => void;
  onSwitchToGrid?: () => void;
  onOpenCoordinateModal?: () => void;
  onEditCustomPin?: (pin: CustomPin) => void;
  onDeleteCustomPin?: (pinId: number) => void;
}

export const CampusMap: React.FC<CampusMapProps> = ({
  buildings,
  devices = [],
  customPins = [],
  selectedBuildingId,
  onSelectBuilding,
  onSwitchToGoogleMap,
  onOpenCoordinateModal,
  onEditCustomPin,
  onDeleteCustomPin,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [activeCustomPinId, setActiveCustomPinId] = useState<number | null>(null);

  const handleZoomIn = () => setZoom((z) => Math.min(240, z + 25));
  const handleZoomOut = () => setZoom((z) => Math.max(100, z - 25));
  const handleResetZoom = () => setZoom(100);

  const findBuildingByNumber = (num: number): Building | undefined =>
    buildings.find((b) => parseInt(b.code, 10) === num || b.id === num);

  const blueprintCustomPins = customPins.filter(
    (p) => p.show_on_blueprint && p.blueprint_x != null && p.blueprint_y != null
  );

  return (
    <div className="relative z-0 isolate bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs dark:bg-[#120c24]/90 dark:border-purple-900/50 dark:shadow-xl dark:shadow-purple-950/20 flex flex-col transition-colors duration-200">
      {/* Map Header & Toolbar */}
      <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 dark:bg-[#160e2b]/95 dark:border-purple-900/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-900/50 dark:text-amber-300 dark:border-amber-400/30">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center flex-wrap gap-2">
              <span>ผังแม่บทมหาวิทยาลัยราชภัฏบุรีรัมย์ (BRU Master Campus Map)</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                ผังมหาวิทยาลัยรวม ปี2570
              </span>
              <span className="text-[10px] bg-purple-100 text-purple-800 border border-purple-200 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30 px-2 py-0.5 rounded-full font-semibold">
                ปักเลขอาคาร {CAMPUS_MAP_PINS.length} จุด
              </span>
              {blueprintCustomPins.length > 0 && (
                <span className="text-[10px] bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30 px-2 py-0.5 rounded-full font-semibold">
                  หมุดพิกัด GPS {blueprintCustomPins.length} จุด
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-purple-200/70">
              คลิกที่เลขอาคารบนผังเพื่อดูรายละเอียดและสถานะอุปกรณ์ประจำอาคาร
            </p>
          </div>
        </div>

        {/* Zoom Controls, GPS Add & Switch to Google Maps */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-purple-900/60 rounded-xl p-0.5 shadow-xs">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 100}
              className="p-1.5 text-slate-600 hover:text-purple-900 hover:bg-slate-100 disabled:opacity-40 dark:text-purple-200 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer disabled:cursor-not-allowed"
              title="ซูมออก"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="px-2 py-1 text-[11px] font-mono font-semibold text-slate-700 hover:text-purple-900 dark:text-purple-200 dark:hover:text-amber-300 transition cursor-pointer"
              title="รีเซ็ตขนาดผัง (100%)"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 240}
              className="p-1.5 text-slate-600 hover:text-purple-900 hover:bg-slate-100 disabled:opacity-40 dark:text-purple-200 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer disabled:cursor-not-allowed"
              title="ซูมเข้า"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {zoom > 100 && (
              <button
                type="button"
                onClick={handleResetZoom}
                className="p-1.5 text-slate-500 hover:text-purple-900 hover:bg-slate-100 dark:text-purple-300 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer border-l border-slate-200 dark:border-purple-900/60 ml-0.5"
                title="รีเซ็ตขนาด 100%"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {onOpenCoordinateModal && (
            <button
              type="button"
              onClick={onOpenCoordinateModal}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition cursor-pointer"
              title="เพิ่มพิกัด GPS / วางลิงก์ Google Maps"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>ปักพิกัด GPS / ลิงก์</span>
            </button>
          )}

          {onSwitchToGoogleMap && (
            <button
              type="button"
              onClick={onSwitchToGoogleMap}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 dark:border-emerald-500/30 transition cursor-pointer shadow-xs"
              title="สลับไปดูแผนที่ Google Maps สภาพแวดล้อมจริง"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>ดู Google Maps</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Master Map Viewport */}
      <div className="relative w-full overflow-auto bg-slate-100 dark:bg-slate-950/80 max-h-[720px] select-none">
        <div
          className="relative mx-auto transition-all duration-150"
          style={{ width: `${zoom}%`, minWidth: zoom > 100 ? `${zoom}%` : '100%' }}
        >
          <img
            src="/campus-map.jpg"
            alt="ผังแม่บทมหาวิทยาลัยราชภัฏบุรีรัมย์"
            className="w-full h-auto block select-none"
            draggable={false}
          />

          {/* Overlaid Building Number Pins */}
          <div className="absolute inset-0 pointer-events-none">
            {CAMPUS_MAP_PINS.map((pin) => {
              const building = findBuildingByNumber(pin.buildingId);
              const targetBuildingId = building?.id ?? pin.buildingId;
              const bDevices = devices.filter((d) => d.building_id === targetBuildingId);
              const hasOffline = bDevices.some((d) => d.status === 'OFFLINE');
              const hasWarning = bDevices.some((d) => d.status === 'WARNING');
              const hasOnline = bDevices.some((d) => d.status === 'ONLINE');
              const isSelected = selectedBuildingId === targetBuildingId;
              const isHovered = hoveredPinId === pin.id;

              return (
                <div
                  key={pin.id}
                  style={{
                    left: `${pin.x}%`,
                    top: `${pin.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute pointer-events-auto ${
                    isHovered ? 'z-50' : isSelected ? 'z-40' : hasOffline ? 'z-30' : 'z-20'
                  }`}
                  onMouseEnter={() => setHoveredPinId(pin.id)}
                  onMouseLeave={() => setHoveredPinId(null)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCustomPinId(null);
                      onSelectBuilding?.(targetBuildingId);
                    }}
                    className={`relative flex items-center justify-center rounded-full font-mono font-extrabold leading-none transition-all duration-150 cursor-pointer select-none shadow-md ${
                      zoom >= 150
                        ? 'h-6 w-6 text-[11px]'
                        : 'h-4 w-4 sm:h-5 sm:w-5 md:h-[22px] md:w-[22px] text-[9px] sm:text-[10px]'
                    } ${
                      isSelected
                        ? 'bg-gradient-to-tr from-purple-700 via-purple-600 to-amber-500 text-white ring-2 ring-amber-300 scale-125 shadow-lg'
                        : hasOffline
                        ? 'bg-rose-600 hover:bg-rose-500 text-white ring-2 ring-white animate-pulse'
                        : hasWarning
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 ring-1.5 ring-white'
                        : hasOnline
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-1.5 ring-white'
                        : 'bg-purple-900/90 hover:bg-purple-700 text-white border border-white/90'
                    }`}
                    title={building ? `#${pin.buildingId} ${building.name}` : `อาคาร ${pin.buildingId}`}
                  >
                    {pin.buildingId}

                    {hasOffline && (
                      <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600 border border-white text-[7px] text-white font-black items-center justify-center">
                          !
                        </span>
                      </span>
                    )}

                    {bDevices.length > 0 && !hasOffline && (
                      <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white text-[7px] font-sans font-bold px-1 rounded-full border border-white leading-tight">
                        {bDevices.length}
                      </span>
                    )}
                  </button>

                  {/* Hover Tooltip */}
                  {isHovered && (
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 w-52 bg-slate-900/95 backdrop-blur-md border border-purple-500/40 rounded-xl p-2.5 text-white shadow-2xl pointer-events-none z-50 text-[11px] ${
                        pin.y < 18 ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="flex items-center space-x-1.5 font-bold text-white mb-1">
                        <span className="bg-purple-700 px-1.5 py-0.5 rounded font-mono text-[10px]">
                          #{pin.buildingId}
                        </span>
                        <span className="truncate">
                          {building?.name || `อาคาร ${pin.buildingId}`}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300 flex items-center justify-between border-t border-slate-700/70 pt-1 mt-1">
                        <span>อุปกรณ์: {bDevices.length} เครื่อง</span>
                        {hasOffline ? (
                          <span className="text-rose-400 font-bold">ขัดข้อง (DOWN)</span>
                        ) : hasOnline ? (
                          <span className="text-emerald-400 font-bold">ออนไลน์ปกติ</span>
                        ) : (
                          <span className="text-slate-400">ยังไม่มีอุปกรณ์</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Optional Custom GPS Pins toggled for Blueprint */}
            {blueprintCustomPins.map((cp) => {
              const linkedBuilding = cp.building_id ? buildings.find((b) => b.id === cp.building_id) : undefined;
              const isOpen = activeCustomPinId === cp.id;

              return (
                <div
                  key={`bp-custom-${cp.id}`}
                  style={{
                    left: `${cp.blueprint_x}%`,
                    top: `${cp.blueprint_y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute pointer-events-auto ${isOpen ? 'z-50' : 'z-30'}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCustomPinId(isOpen ? null : cp.id);
                      if (linkedBuilding) {
                        onSelectBuilding?.(linkedBuilding.id);
                      }
                    }}
                    className={`flex items-center justify-center rounded-full bg-sky-500 hover:bg-sky-400 text-white ring-2 ring-white shadow-lg transition-all cursor-pointer ${
                      zoom >= 150 ? 'h-6 w-6' : 'h-5 w-5'
                    } ${isOpen ? 'scale-125 ring-amber-300' : ''}`}
                    title={`${cp.name} (${cp.lat.toFixed(5)}, ${cp.lng.toFixed(5)})`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                  </button>

                  {isOpen && (
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 w-60 bg-slate-900/95 backdrop-blur-md border border-sky-400/60 rounded-2xl p-3 text-white shadow-2xl z-50 text-xs space-y-2 ${
                        (cp.blueprint_y ?? 50) < 25 ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-block text-[10px] bg-sky-500/20 text-sky-300 border border-sky-400/30 px-1.5 py-0.2 rounded font-semibold mb-1">
                            หมุดพิกัด GPS
                          </span>
                          <h4 className="font-bold text-white text-xs leading-snug">{cp.name}</h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCustomPinId(null)}
                          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-[11px] font-mono text-sky-300 bg-slate-950/80 px-2 py-1 rounded-lg border border-slate-800">
                        {cp.lat.toFixed(6)}, {cp.lng.toFixed(6)}
                      </div>

                      {cp.note && <p className="text-[11px] text-slate-300">{cp.note}</p>}
                      {linkedBuilding && (
                        <div className="text-[11px] text-amber-300">
                          อาคาร: #{linkedBuilding.code} {linkedBuilding.name}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-800">
                        <a
                          href={`https://www.google.com/maps?q=${cp.lat},${cp.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center space-x-1 text-[11px] text-sky-300 hover:text-sky-200 underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>เปิด Maps</span>
                        </a>
                        <div className="flex items-center space-x-1">
                          {onEditCustomPin && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCustomPinId(null);
                                onEditCustomPin(cp);
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold flex items-center space-x-1 cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>แก้</span>
                            </button>
                          )}
                          {onDeleteCustomPin && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCustomPinId(null);
                                onDeleteCustomPin(cp.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 text-[11px] font-semibold flex items-center space-x-1 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>ลบ</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Status & Legend Bar under Map */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 dark:bg-slate-950/60 dark:border-slate-800/80 flex flex-wrap items-center justify-between text-xs text-slate-600 dark:text-slate-400 gap-2">
        <div className="flex items-center space-x-2">
          <Info className="h-3.5 w-3.5 text-purple-700 dark:text-indigo-400 shrink-0" />
          <span>
            {selectedBuildingId ? (
              <>
                กำลังแสดงข้อมูล:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {buildings.find((b) => b.id === selectedBuildingId)?.name || `อาคาร ${selectedBuildingId}`}
                </strong>
              </>
            ) : (
              'คลิกที่หมุดเลขอาคารบนผังเพื่อดูรายละเอียดและอุปกรณ์ประจำอาคาร'
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="flex items-center space-x-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 inline-block" />
            <span>ปกติ (UP)</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600 inline-block" />
            <span>ขัดข้อง (! DOWN)</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-purple-900 inline-block" />
            <span>ยังไม่มีอุปกรณ์</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500 inline-block" />
            <span>หมุดพิกัด GPS</span>
          </span>
        </div>
      </div>
    </div>
  );
};
