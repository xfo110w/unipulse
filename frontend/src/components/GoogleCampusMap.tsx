import React, { useState, useEffect, useRef } from 'react';
import {
  Globe, MapPin, Layers, ZoomIn, ZoomOut,
  RotateCcw, Compass, ShieldCheck, Info, X, Map as MapIcon,
  Navigation, ExternalLink, Edit3, Trash2
} from 'lucide-react';
import { Building, Device, CustomPin } from '../types';
import { GOOGLE_MAP_PINS } from '../data/googleMapPins';

interface GoogleCampusMapProps {
  buildings: Building[];
  devices: Device[];
  customPins?: CustomPin[];
  previewCoord?: { lat: number; lng: number; label?: string } | null;
  focusTarget?: { lat: number; lng: number; ts: number } | null;
  selectedBuildingId: number | null;
  onSelectBuilding: (buildingId: number) => void;
  onSwitchToBlueprint?: () => void;
  onOpenCoordinateModal?: (prefill?: { lat?: number; lng?: number }) => void;
  onEditCustomPin?: (pin: CustomPin) => void;
  onDeleteCustomPin?: (pinId: number) => void;
  onClearPreview?: () => void;
}

// Web Mercator projection formulas (EPSG:3857) - used by Google Maps & Leaflet
function latLngToWorldPixel(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPixelToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = 256 * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - 2 * Math.PI * (y / scale);
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

export const GoogleCampusMap: React.FC<GoogleCampusMapProps> = ({
  buildings,
  devices,
  customPins = [],
  previewCoord = null,
  focusTarget = null,
  selectedBuildingId,
  onSelectBuilding,
  onSwitchToBlueprint,
  onOpenCoordinateModal,
  onEditCustomPin,
  onDeleteCustomPin,
  onClearPreview,
}) => {
  // Map Type: 'hybrid' (satellite + labels) vs 'roadmap' (vector standard map)
  const [mapType, setMapType] = useState<'hybrid' | 'roadmap'>('hybrid');
  // Zoom level: default 17 covers BRU campus nicely (range 14 to 20)
  const [zoomLevel, setZoomLevel] = useState<number>(17);

  // BRU coordinates center: 14.98910, 103.10000 (centered on campus)
  const defaultCenter = { lat: 14.98910, lng: 103.10000 };
  const [center, setCenter] = useState<{ lat: number; lng: number }>(defaultCenter);

  // Dimensions of map container
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 800, height: 600 });
  const mapViewportRef = useRef<HTMLDivElement>(null);

  const [activePopupPinId, setActivePopupPinId] = useState<string | null>(null);
  const [activeCustomPinId, setActiveCustomPinId] = useState<number | null>(null);

  // Interactive Panning State
  const [isDraggingMap, setIsDraggingMap] = useState<boolean>(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; startWorldX: number; startWorldY: number } | null>(null);

  // Focus & zoom onto target coordinates when jumping from GPS search/save (derived during render)
  const [prevFocusTs, setPrevFocusTs] = useState<number | null>(null);
  if (focusTarget && focusTarget.ts !== prevFocusTs) {
    setPrevFocusTs(focusTarget.ts);
    setCenter({ lat: focusTarget.lat, lng: focusTarget.lng });
    setZoomLevel((prev) => Math.max(prev, 18));
    setActivePopupPinId(null);
    setActiveCustomPinId(null);
  }

  // Measure container size
  useEffect(() => {
    const updateSize = () => {
      if (mapViewportRef.current) {
        setContainerSize({
          width: mapViewportRef.current.clientWidth || 800,
          height: mapViewportRef.current.clientHeight || 600,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // World pixel coordinates of current center
  const centerWorld = latLngToWorldPixel(center.lat, center.lng, zoomLevel);

  // Compute visible tile ranges
  const minWorldX = centerWorld.x - containerSize.width / 2;
  const maxWorldX = centerWorld.x + containerSize.width / 2;
  const minWorldY = centerWorld.y - containerSize.height / 2;
  const maxWorldY = centerWorld.y + containerSize.height / 2;

  const minTileX = Math.floor(minWorldX / 256);
  const maxTileX = Math.floor(maxWorldX / 256);
  const minTileY = Math.floor(minWorldY / 256);
  const maxTileY = Math.floor(maxWorldY / 256);

  // Generate tiles array
  const tiles: Array<{ x: number; y: number; left: number; top: number; url: string; key: string }> = [];
  const tileMode = mapType === 'roadmap' ? 'm' : 'y';

  for (let tx = minTileX; tx <= maxTileX; tx++) {
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      const tileLeft = tx * 256 - centerWorld.x + containerSize.width / 2;
      const tileTop = ty * 256 - centerWorld.y + containerSize.height / 2;
      const sub = Math.abs((tx + ty) % 4);
      const url = `https://mt${sub}.google.com/vt/lyrs=${tileMode}&x=${tx}&y=${ty}&z=${zoomLevel}`;
      tiles.push({ x: tx, y: ty, left: tileLeft, top: tileTop, url, key: `${tx}-${ty}-${zoomLevel}-${mapType}` });
    }
  }

  // Panning with Mouse Drag
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsDraggingMap(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingMap || !dragStartRef.current) return;

    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;

    const newWorldX = dragStartRef.current.startWorldX - dx;
    const newWorldY = dragStartRef.current.startWorldY - dy;
    const newCenter = worldPixelToLatLng(newWorldX, newWorldY, zoomLevel);

    // Allow panning smoothly even if custom GPS pins are slightly outside campus
    const clampedLat = Math.max(-85, Math.min(85, newCenter.lat));
    const clampedLng = Math.max(-180, Math.min(180, newCenter.lng));

    setCenter({ lat: clampedLat, lng: clampedLng });
  };

  const handleMouseUp = () => {
    setIsDraggingMap(false);
    dragStartRef.current = null;
  };

  const minZoom = 14;
  const maxZoom = 20;

  // Non-passive native wheel listener so preventDefault stops page scroll without console warnings
  useEffect(() => {
    const el = mapViewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY < 0) {
        setZoomLevel((prev) => Math.min(prev + 1, maxZoom));
      } else if (e.deltaY > 0) {
        setZoomLevel((prev) => Math.max(prev - 1, minZoom));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 1, maxZoom));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 1, minZoom));
  const handleResetZoom = () => {
    setCenter(defaultCenter);
    setZoomLevel(17);
  };

  const findBuildingByNumber = (num: number): Building | undefined =>
    buildings.find((b) => parseInt(b.code, 10) === num || b.id === num);

  return (
    <div className="relative z-0 isolate bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs dark:bg-[#120c24]/90 dark:border-purple-900/50 dark:shadow-xl dark:shadow-purple-950/20 flex flex-col transition-colors duration-200 select-none">
      {/* Header & Controls Toolbar */}
      <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 dark:bg-[#160e2b]/95 dark:border-purple-900/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/30 shrink-0">
            <Globe className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2 flex-wrap">
              <span>Google Maps — มหาวิทยาลัยราชภัฏบุรีรัมย์</span>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold whitespace-nowrap">
                ปักเลขอาคาร {GOOGLE_MAP_PINS.length} จุด
              </span>
              {customPins.length > 0 && (
                <span className="text-[10px] bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30 px-2 py-0.5 rounded-full font-semibold whitespace-nowrap">
                  หมุดพิกัด GPS {customPins.length} จุด
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-purple-200/70 truncate">
              แผนที่ดาวเทียมเลื่อนและซูมได้อิสระ • คลิกที่ตัวเลขอาคารหรือหมุด GPS เพื่อตรวจดูข้อมูล
            </p>
          </div>
        </div>

        {/* Action Controls - Aligned Right */}
        <div className="ml-auto flex items-center justify-end space-x-2 flex-wrap gap-2">
          {/* Layer switcher: Hybrid vs Roadmap */}
          <div className="flex items-center bg-white border border-slate-200 text-slate-700 shadow-xs dark:bg-[#1a1233] dark:border-purple-900/60 dark:text-purple-200 rounded-xl p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setMapType('hybrid')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer flex items-center space-x-1 ${
                mapType === 'hybrid'
                  ? 'bg-purple-700 text-white dark:bg-purple-800 dark:text-amber-300 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-purple-300/80 dark:hover:text-white'
              }`}
              title="ภาพถ่ายดาวเทียมพร้อมชื่อสถานที่"
            >
              <Layers className="h-3 w-3" />
              <span>ดาวเทียม</span>
            </button>
            <button
              type="button"
              onClick={() => setMapType('roadmap')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer flex items-center space-x-1 ${
                mapType === 'roadmap'
                  ? 'bg-purple-700 text-white dark:bg-purple-800 dark:text-amber-300 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-purple-300/80 dark:hover:text-white'
              }`}
              title="แผนที่ถนนและผังเมือง"
            >
              <Compass className="h-3 w-3" />
              <span>แผนที่</span>
            </button>
          </div>

          {/* Add / Jump by GPS or Google Maps Link */}
          {onOpenCoordinateModal && (
            <button
              type="button"
              onClick={() => onOpenCoordinateModal()}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition cursor-pointer shrink-0"
              title="กรอกเลข Lat, Lng หรือวางลิงก์ Google Maps เพื่อดูตำแหน่งหรือปักหมุด"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>ปักพิกัด GPS / ลิงก์</span>
            </button>
          )}

          {/* Quick jump to custom blueprint map */}
          {onSwitchToBlueprint && (
            <button
              type="button"
              onClick={onSwitchToBlueprint}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-700 text-white hover:bg-purple-800 shadow-xs dark:bg-purple-800 dark:hover:bg-purple-700 dark:text-amber-300 dark:border dark:border-amber-400/40 transition cursor-pointer shrink-0"
              title="สลับไปดูผังแม่บทพิมพ์เขียว"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>ผังแม่บทพิมพ์เขียว</span>
            </button>
          )}
        </div>
      </div>

      {/* Map Viewport Area (Interactive Slippy Map with Google Satellite Tiles) */}
      <div
        ref={mapViewportRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative z-0 isolate w-full h-[520px] sm:h-[620px] bg-slate-950 overflow-hidden ${
          isDraggingMap ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Floating Zoom Controls at Top-Left */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-3 z-30 flex items-center bg-white/95 dark:bg-[#160e2b]/95 backdrop-blur-md border border-slate-200 dark:border-purple-900/70 text-slate-700 dark:text-purple-200 rounded-xl p-0.5 shadow-lg"
        >
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-1.5 text-slate-600 hover:text-purple-900 hover:bg-slate-100 dark:text-purple-200 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer"
            title="ซูมเข้า (+)"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            className="px-2 py-1 text-[11px] font-mono font-semibold text-slate-600 hover:text-purple-900 dark:text-purple-300/80 dark:hover:text-amber-300 transition cursor-pointer"
            title="รีเซ็ตซูมครอบคลุมทั้งมหาลัย (z=17)"
          >
            z:{zoomLevel}
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-1.5 text-slate-600 hover:text-purple-900 hover:bg-slate-100 dark:text-purple-200 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer"
            title="ซูมออก (-)"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            className="p-1.5 text-slate-400 hover:text-purple-900 hover:bg-slate-100 dark:text-purple-400 dark:hover:text-amber-300 dark:hover:bg-purple-900/50 rounded-lg transition cursor-pointer ml-0.5 border-l border-slate-200 dark:border-purple-900/60"
            title="รีเซ็ตเป็นมุมมองศูนย์กลาง มรภ.บุรีรัมย์"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live Pannable Google Satellite Tiles Grid */}
        <div className="absolute inset-0 pointer-events-none">
          {tiles.map(tile => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              draggable={false}
              className="absolute w-[256px] h-[256px] select-none block"
              style={{
                left: `${tile.left}px`,
                top: `${tile.top}px`,
              }}
            />
          ))}
        </div>

        {/* Overlaid Building Pins + Custom GPS Pins */}
        <div className="absolute inset-0 pointer-events-none z-20">
          {GOOGLE_MAP_PINS.map((pin) => {
            const building = findBuildingByNumber(pin.buildingId);
            const targetBuildingId = building?.id ?? pin.buildingId;

            const pinWorld = latLngToWorldPixel(pin.lat, pin.lng, zoomLevel);
            const screenX = pinWorld.x - centerWorld.x + containerSize.width / 2;
            const screenY = pinWorld.y - centerWorld.y + containerSize.height / 2;

            if (screenX < -60 || screenX > containerSize.width + 60 || screenY < -60 || screenY > containerSize.height + 60) {
              return null;
            }

            const bDevices = devices.filter(d => d.building_id === targetBuildingId);
            const hasOffline = bDevices.some(d => d.status === 'OFFLINE');
            const hasWarning = bDevices.some(d => d.status === 'WARNING');
            const hasOnline = bDevices.some(d => d.status === 'ONLINE');
            const isSelected = selectedBuildingId === targetBuildingId;
            const isPopupOpen = activePopupPinId === pin.id;

            return (
              <div
                key={pin.id}
                style={{
                  position: 'absolute',
                  left: `${screenX}px`,
                  top: `${screenY}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`transition-transform duration-100 ${
                  isPopupOpen ? 'z-50' : isSelected ? 'z-40' : hasOffline ? 'z-30' : 'z-20'
                }`}
              >
                {/* Building Number Pin Badge */}
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveCustomPinId(null);
                    onSelectBuilding(targetBuildingId);
                    setActivePopupPinId(isPopupOpen ? null : pin.id);
                  }}
                  className={`relative flex items-center justify-center font-mono font-black transition-all cursor-pointer pointer-events-auto select-none ${
                    isSelected
                      ? 'h-8 w-8 rounded-full bg-gradient-to-tr from-purple-700 via-purple-600 to-amber-500 text-white text-xs ring-3 ring-amber-400 shadow-xl scale-110'
                      : hasOffline
                      ? 'h-7 w-7 rounded-full bg-rose-600 text-white text-[11px] ring-2 ring-white shadow-lg animate-pulse'
                      : hasWarning
                      ? 'h-7 w-7 rounded-full bg-amber-500 text-slate-950 text-[11px] ring-2 ring-white shadow-md'
                      : hasOnline
                      ? 'h-7 w-7 rounded-full bg-emerald-600 text-white text-[11px] ring-2 ring-emerald-300 shadow-md'
                      : 'h-6 w-6 rounded-full bg-purple-900/90 hover:bg-purple-800 text-purple-100 text-[10px] border border-purple-400/60 shadow-md'
                  }`}
                  title={building ? `#${pin.buildingId} ${building.name}` : `อาคาร ${pin.buildingId}`}
                >
                  {pin.buildingId}

                  {hasOffline && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600 border border-white text-[7px] text-white font-bold items-center justify-center">!</span>
                    </span>
                  )}

                  {bDevices.length > 0 && !hasOffline && (
                    <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white text-[8px] font-sans font-bold px-1 rounded-full border border-white">
                      {bDevices.length}
                    </span>
                  )}
                </button>

                {/* Inspect Popup Card */}
                {isPopupOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-slate-900/95 backdrop-blur-md border border-purple-500/50 rounded-2xl p-3 text-white shadow-2xl pointer-events-auto z-50 text-xs"
                  >
                    <div className="flex items-start justify-between gap-1 mb-1">
                      <div className="flex items-center space-x-1.5">
                        <span className="bg-purple-700 text-white px-1.5 py-0.2 rounded font-mono font-bold text-[10px]">
                          #{pin.buildingId}
                        </span>
                        <span className="font-bold text-white text-xs leading-tight">
                          {building?.name || `อาคาร ${pin.buildingId}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePopupPinId(null)}
                        className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>

                    <p className="text-[11px] text-purple-200/80 mb-2 line-clamp-2">
                      {building?.description || 'ไม่มีคำอธิบาย'}
                    </p>

                    <div className="p-2 rounded-xl bg-slate-950/80 border border-purple-900/60 mb-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">สถานะอุปกรณ์:</span>
                        {hasOffline ? (
                          <span className="font-bold text-rose-400 flex items-center space-x-1">
                            <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse"></span>
                            <span>มีปัญหา (DOWN)</span>
                          </span>
                        ) : hasOnline ? (
                          <span className="font-bold text-emerald-400 flex items-center space-x-1">
                            <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                            <span>ปกติ ({bDevices.length} เครื่อง)</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">ยังไม่มีอุปกรณ์</span>
                        )}
                      </div>

                      {bDevices.slice(0, 2).map(d => (
                        <div key={d.id} className="text-[10px] text-slate-300 truncate flex items-center justify-between">
                          <span className="truncate">{d.name}</span>
                          <span
                            className={
                              d.status === 'OFFLINE'
                                ? 'text-rose-400 font-bold'
                                : d.status === 'WARNING'
                                ? 'text-amber-400 font-bold'
                                : d.status === 'ONLINE'
                                ? 'text-emerald-400'
                                : 'text-slate-400'
                            }
                          >
                            {d.status === 'ONLINE'
                              ? 'UP'
                              : d.status === 'OFFLINE'
                              ? 'DOWN'
                              : d.status === 'WARNING'
                              ? 'WARN'
                              : d.status === 'MAINTENANCE'
                              ? 'MAINT'
                              : 'WAIT'}
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectBuilding(targetBuildingId);
                        setActivePopupPinId(null);
                        setTimeout(() => {
                          const el = document.getElementById('building-details-section');
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 50);
                      }}
                      className="w-full py-1.5 px-3 rounded-xl bg-purple-700 hover:bg-purple-600 text-amber-200 font-bold text-xs transition cursor-pointer text-center"
                    >
                      🔍 ตรวจดูอุปกรณ์และจัดการสัญญาณ
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Saved Custom GPS Pins */}
          {customPins.map((cp) => {
            const pinWorld = latLngToWorldPixel(cp.lat, cp.lng, zoomLevel);
            const screenX = pinWorld.x - centerWorld.x + containerSize.width / 2;
            const screenY = pinWorld.y - centerWorld.y + containerSize.height / 2;

            if (screenX < -60 || screenX > containerSize.width + 60 || screenY < -60 || screenY > containerSize.height + 60) {
              return null;
            }

            const linkedBuilding = cp.building_id ? buildings.find((b) => b.id === cp.building_id) : undefined;
            const isPopupOpen = activeCustomPinId === cp.id;

            return (
              <div
                key={`custom-${cp.id}`}
                style={{
                  position: 'absolute',
                  left: `${screenX}px`,
                  top: `${screenY}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={isPopupOpen ? 'z-50' : 'z-30'}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePopupPinId(null);
                    setActiveCustomPinId(isPopupOpen ? null : cp.id);
                    if (linkedBuilding) {
                      onSelectBuilding(linkedBuilding.id);
                    }
                  }}
                  className={`relative flex items-center justify-center h-7 w-7 rounded-full bg-sky-500 hover:bg-sky-400 text-white ring-2 ring-white shadow-lg transition-all cursor-pointer pointer-events-auto ${
                    isPopupOpen ? 'scale-125 ring-amber-300' : ''
                  }`}
                  title={`${cp.name} (${cp.lat.toFixed(5)}, ${cp.lng.toFixed(5)})`}
                >
                  <MapPin className="h-4 w-4" />
                </button>

                {isPopupOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-slate-900/95 backdrop-blur-md border border-sky-400/60 rounded-2xl p-3 text-white shadow-2xl pointer-events-auto z-50 text-xs space-y-2"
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
                        className="text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-[11px] font-mono text-sky-300 bg-slate-950/80 px-2 py-1 rounded-lg border border-slate-800">
                      {cp.lat.toFixed(6)}, {cp.lng.toFixed(6)}
                    </div>

                    {cp.note && (
                      <p className="text-[11px] text-slate-300 leading-relaxed">{cp.note}</p>
                    )}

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

          {/* Temporary Preview Marker (Jump / View Coordinate without saving yet) */}
          {previewCoord && (() => {
            const pinWorld = latLngToWorldPixel(previewCoord.lat, previewCoord.lng, zoomLevel);
            const screenX = pinWorld.x - centerWorld.x + containerSize.width / 2;
            const screenY = pinWorld.y - centerWorld.y + containerSize.height / 2;
            if (screenX < -60 || screenX > containerSize.width + 60 || screenY < -60 || screenY > containerSize.height + 60) {
              return null;
            }
            return (
              <div
                style={{
                  position: 'absolute',
                  left: `${screenX}px`,
                  top: `${screenY}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="z-50 pointer-events-auto"
              >
                <div className="relative flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-10 w-10 rounded-full bg-amber-400 opacity-60" />
                  <div className="relative h-8 w-8 rounded-full bg-amber-400 text-slate-950 ring-3 ring-white shadow-2xl flex items-center justify-center">
                    <Navigation className="h-4 w-4" />
                  </div>
                </div>
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 bg-slate-900/95 border border-amber-400 rounded-xl p-2.5 text-white shadow-2xl text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-300 text-[11px]">
                      {previewCoord.label || 'ตำแหน่งพิกัดที่ค้นหา'}
                    </span>
                    {onClearPreview && (
                      <button
                        type="button"
                        onClick={onClearPreview}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-200">
                    {previewCoord.lat.toFixed(6)}, {previewCoord.lng.toFixed(6)}
                  </div>
                  {onOpenCoordinateModal && (
                    <button
                      type="button"
                      onClick={() => onOpenCoordinateModal({ lat: previewCoord.lat, lng: previewCoord.lng })}
                      className="w-full py-1 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer"
                    >
                      บันทึกเป็นหมุดถาวร
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Floating Campus Badge */}
        <div className="absolute bottom-4 left-4 z-20 pointer-events-none hidden sm:flex items-center space-x-2 bg-slate-900/85 backdrop-blur-md border border-purple-500/30 text-white px-3 py-2 rounded-xl shadow-lg">
          <MapPin className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="text-left text-xs">
            <div className="font-bold text-white flex items-center space-x-1.5">
              <span>มหาวิทยาลัยราชภัฏบุรีรัมย์ (BRU)</span>
              <span className="text-[10px] text-amber-300 bg-amber-400/20 px-1.5 py-0.2 rounded font-mono">
                {GOOGLE_MAP_PINS.length} อาคาร
              </span>
            </div>
            <div className="text-[11px] text-purple-200/80">
              ถ.จิระ ต.ในเมือง อ.เมือง จ.บุรีรัมย์ 31000
            </div>
          </div>
        </div>
      </div>

      {/* Info Footer */}
      <div className="p-4 bg-slate-50/70 border-t border-slate-200 dark:bg-[#160e2b]/95 dark:border-purple-900/50 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex items-start space-x-2 text-slate-600 dark:text-purple-200/80">
            <Info className="h-4 w-4 text-purple-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800 dark:text-white">
                วิธีใช้งานแผนที่ Google Maps:
              </span>{' '}
              คลิกค้างแล้วลากเพื่อเลื่อนดูอาคาร หมุนล้อเมาส์เพื่อซูม หรือกดปุ่ม <strong>"ปักพิกัด GPS / ลิงก์"</strong> เพื่อวางเลข Lat, Lng หรือลิงก์แชร์จากมือถือได้ทันที
            </div>
          </div>

          <div className="flex items-center space-x-3 text-[11px] text-slate-500 dark:text-purple-300/70 shrink-0">
            <span className="flex items-center space-x-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500 inline-block" />
              <span>หมุดพิกัด GPS</span>
            </span>
            <span className="flex items-center space-x-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span>เลื่อนและซูมได้อย่างอิสระ</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
