import React, { useState, useEffect } from 'react';
import {
  MapPin, Link2, Navigation, X, CheckCircle2, AlertCircle,
  Loader2, Map as MapIcon, Globe, Sparkles
} from 'lucide-react';
import { Building, CustomPin } from '../types';
import { parseCoordinateInput } from '../utils/coordinateParser';
import { geoToBlueprintPercent } from '../utils/geoToBlueprint';
import { api } from '../api';

interface CoordinatePinModalProps {
  isOpen: boolean;
  onClose: () => void;
  buildings: Building[];
  editingPin?: CustomPin | null;
  initialLat?: number;
  initialLng?: number;
  defaultShowOnBlueprint?: boolean;
  onPreviewLocation: (coord: { lat: number; lng: number; label?: string }) => void;
  onSaved: (pin: CustomPin, isEdit: boolean) => void;
}

export const CoordinatePinModal: React.FC<CoordinatePinModalProps> = ({
  isOpen,
  onClose,
  buildings,
  editingPin,
  initialLat,
  initialLng,
  defaultShowOnBlueprint = false,
  onPreviewLocation,
  onSaved,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [buildingId, setBuildingId] = useState<string>('');
  const [showOnBlueprint, setShowOnBlueprint] = useState<boolean>(defaultShowOnBlueprint);
  const [blueprintX, setBlueprintX] = useState<string>('');
  const [blueprintY, setBlueprintY] = useState<string>('');
  const [blueprintInBounds, setBlueprintInBounds] = useState<boolean>(true);

  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [needsRemote, setNeedsRemote] = useState<boolean>(false);
  const [isResolvingLink, setIsResolvingLink] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setParseStatus(null);
    setNeedsRemote(false);

    if (editingPin) {
      setRawInput(`${editingPin.lat}, ${editingPin.lng}`);
      setLatStr(String(editingPin.lat));
      setLngStr(String(editingPin.lng));
      setName(editingPin.name);
      setNote(editingPin.note || '');
      setBuildingId(editingPin.building_id ? String(editingPin.building_id) : '');
      setShowOnBlueprint(Boolean(editingPin.show_on_blueprint));
      if (editingPin.blueprint_x != null && editingPin.blueprint_y != null) {
        setBlueprintX(String(editingPin.blueprint_x));
        setBlueprintY(String(editingPin.blueprint_y));
        setBlueprintInBounds(true);
      } else {
        const est = geoToBlueprintPercent(editingPin.lat, editingPin.lng);
        setBlueprintX(String(est.x));
        setBlueprintY(String(est.y));
        setBlueprintInBounds(est.inBounds);
      }
    } else {
      const initLat = initialLat !== undefined ? String(initialLat) : '';
      const initLng = initialLng !== undefined ? String(initialLng) : '';
      setRawInput(initLat && initLng ? `${initLat}, ${initLng}` : '');
      setLatStr(initLat);
      setLngStr(initLng);
      setName('');
      setNote('');
      setBuildingId('');
      setShowOnBlueprint(defaultShowOnBlueprint);
      if (initialLat !== undefined && initialLng !== undefined) {
        const est = geoToBlueprintPercent(initialLat, initialLng);
        setBlueprintX(String(est.x));
        setBlueprintY(String(est.y));
        setBlueprintInBounds(est.inBounds);
      } else {
        setBlueprintX('');
        setBlueprintY('');
        setBlueprintInBounds(true);
      }
    }
  }, [isOpen, editingPin, initialLat, initialLng, defaultShowOnBlueprint]);

  if (!isOpen) return null;

  const applyLatLng = (lat: number, lng: number, sourceLabel?: string) => {
    setLatStr(String(lat));
    setLngStr(String(lng));
    const est = geoToBlueprintPercent(lat, lng);
    setBlueprintX(String(est.x));
    setBlueprintY(String(est.y));
    setBlueprintInBounds(est.inBounds);
    if (sourceLabel) {
      setParseStatus(`ตรวจพบพิกัดจาก: ${sourceLabel}`);
    }
    setErrorMsg(null);
  };

  const handleResolveRemoteLink = async (textToResolve?: string) => {
    const target = (textToResolve ?? rawInput).trim();
    if (!target) return;
    setIsResolvingLink(true);
    setErrorMsg(null);
    setParseStatus(null);
    try {
      const res = await api.resolveMapLink(target);
      applyLatLng(res.lat, res.lng, 'ลิงก์ Google Maps (แกะพิกัดสำเร็จ)');
      setNeedsRemote(false);
    } catch (err: any) {
      setErrorMsg(err.message || 'ไม่สามารถแกะพิกัดจากลิงก์นี้ได้');
    } finally {
      setIsResolvingLink(false);
    }
  };

  const handleRawInputChange = (val: string) => {
    setRawInput(val);
    setErrorMsg(null);
    const out = parseCoordinateInput(val);
    if (out.parsed) {
      setNeedsRemote(false);
      applyLatLng(out.parsed.lat, out.parsed.lng, out.parsed.sourceLabel);
    } else if (out.needsRemoteResolve) {
      setNeedsRemote(true);
      setParseStatus('ตรวจพบลิงก์แผนที่ — กด "แกะพิกัดจากลิงก์" เพื่อดึงค่า Lat, Lng');
    } else {
      setNeedsRemote(false);
      setParseStatus(null);
    }
  };

  const handleManualLatLngChange = (newLat: string, newLng: string) => {
    setLatStr(newLat);
    setLngStr(newLng);
    setErrorMsg(null);
    const lat = parseFloat(newLat);
    const lng = parseFloat(newLng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      const est = geoToBlueprintPercent(lat, lng);
      setBlueprintX(String(est.x));
      setBlueprintY(String(est.y));
      setBlueprintInBounds(est.inBounds);
    }
  };

  const getValidatedLatLng = (): { lat: number; lng: number } | null => {
    const lat = parseFloat(latStr.trim());
    const lng = parseFloat(lngStr.trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setErrorMsg('กรุณากรอกค่า Latitude (-90 ถึง 90) และ Longitude (-180 ถึง 180) ให้ถูกต้อง');
      return null;
    }
    return { lat, lng };
  };

  const handlePreview = () => {
    const coords = getValidatedLatLng();
    if (!coords) return;
    onPreviewLocation({
      lat: coords.lat,
      lng: coords.lng,
      label: name.trim() || undefined,
    });
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const coords = getValidatedLatLng();
    if (!coords) return;
    if (!name.trim()) {
      setErrorMsg('กรุณาระบุชื่อจุดพิกัด (เช่น เสา WiFi หน้าหอพัก)');
      return;
    }

    let bx: number | null = null;
    let by: number | null = null;
    if (showOnBlueprint) {
      const parsedX = parseFloat(blueprintX);
      const parsedY = parseFloat(blueprintY);
      if (Number.isFinite(parsedX) && Number.isFinite(parsedY)) {
        bx = Math.max(0, Math.min(100, Math.round(parsedX * 10) / 10));
        by = Math.max(0, Math.min(100, Math.round(parsedY * 10) / 10));
      } else {
        const est = geoToBlueprintPercent(coords.lat, coords.lng);
        bx = est.x;
        by = est.y;
      }
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        name: name.trim(),
        note: note.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
        building_id: buildingId ? parseInt(buildingId, 10) : null,
        show_on_blueprint: showOnBlueprint,
        blueprint_x: bx,
        blueprint_y: by,
      };
      const saved = editingPin
        ? await api.updateCustomPin(editingPin.id, payload)
        : await api.createCustomPin(payload);
      onSaved(saved, Boolean(editingPin));
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'บันทึกพิกัดไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  };

  const sortedBuildings = [...buildings].sort((a, b) => {
    const numA = parseInt(a.code, 10) || parseInt(a.name.replace(/\D/g, ''), 10) || a.id;
    const numB = parseInt(b.code, 10) || parseInt(b.name.replace(/\D/g, ''), 10) || b.id;
    return numA - numB;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-[#160e2b] border border-slate-200 dark:border-purple-800/70 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-purple-800 to-indigo-800 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/30">
              <Navigation className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                {editingPin ? 'แก้ไขหมุดพิกัด GPS' : 'เพิ่มพิกัด GPS / วางลิงก์ Google Maps'}
              </h3>
              <p className="text-[11px] text-purple-200/80">
                รองรับเลข Lat, Lng, พิกัดองศา (DMS), ลิงก์ Google Maps เต็ม และลิงก์สั้นมือถือ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-purple-200 hover:text-white hover:bg-purple-700/60 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Smart Paste Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center space-x-1.5">
              <Link2 className="h-3.5 w-3.5 text-purple-600 dark:text-amber-400" />
              <span>วางพิกัด หรือ ลิงก์ Google Maps ที่ช่างส่งมา</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={rawInput}
                onChange={(e) => handleRawInputChange(e.target.value)}
                placeholder="เช่น 14.98910, 103.10000 หรือ https://maps.app.goo.gl/..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              {needsRemote && (
                <button
                  type="button"
                  onClick={() => handleResolveRemoteLink()}
                  disabled={isResolvingLink}
                  className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold flex items-center space-x-1.5 shrink-0 cursor-pointer transition"
                >
                  {isResolvingLink ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{isResolvingLink ? 'กำลังแกะ...' : 'แกะพิกัดจากลิงก์'}</span>
                </button>
              )}
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              ตัวอย่างที่รองรับ: <code className="font-mono">14.98910, 103.10000</code> •{' '}
              <code className="font-mono">14°59'20.8"N 103°06'00.0"E</code> • ลิงก์แชร์ Google Maps
            </div>
            {parseStatus && (
              <div className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center space-x-1 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{parseStatus}</span>
              </div>
            )}
          </div>

          {/* Direct Lat / Lng Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Latitude (ละติจูด) *
              </label>
              <input
                type="number"
                step="any"
                required
                value={latStr}
                onChange={(e) => handleManualLatLngChange(e.target.value, lngStr)}
                placeholder="14.98910"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Longitude (ลองจิจูด) *
              </label>
              <input
                type="number"
                step="any"
                required
                value={lngStr}
                onChange={(e) => handleManualLatLngChange(latStr, e.target.value)}
                placeholder="103.10000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Quick Jump / Preview Only Button */}
          {!editingPin && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50">
              <div className="text-xs text-sky-900 dark:text-sky-200">
                <div className="font-semibold flex items-center space-x-1">
                  <Globe className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>ดูตำแหน่งบน Google Maps ก่อนบันทึก</span>
                </div>
                <div className="text-[11px] text-sky-700/80 dark:text-sky-300/70">
                  เลื่อนแผนที่ไปจุดนี้ทันทีโดยยังไม่บันทึกลงฐานข้อมูล
                </div>
              </div>
              <button
                type="button"
                onClick={handlePreview}
                className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
              >
                ดูตำแหน่งทันที
              </button>
            </div>
          )}

          {/* Save Pin Details */}
          <div className="pt-2 border-t border-slate-200 dark:border-purple-900/50 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                ชื่อจุดพิกัด (สำหรับปักค้างบนแผนที่) *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น เสา WiFi ลานจอดรถ, ตู้ Switch อาคาร 15 ชั้น 1"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  เชื่อมโยงอาคาร (ไม่บังคับ)
                </label>
                <select
                  value={buildingId}
                  onChange={(e) => setBuildingId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">-- ไม่ระบุอาคาร (จุดอิสระ) --</option>
                  {sortedBuildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{b.code} {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  หมายเหตุ / จุดสังเกต (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น ข้างประตู 1, ชั้น 2 ฝั่งขวา"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-purple-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            {/* Optional Blueprint Mapping */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-purple-900/50 space-y-2.5">
              <label className="flex items-start space-x-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOnBlueprint}
                  onChange={(e) => setShowOnBlueprint(e.target.checked)}
                  className="mt-0.5 rounded text-purple-700 focus:ring-purple-500 h-4 w-4 cursor-pointer"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center space-x-1.5">
                    <MapIcon className="h-3.5 w-3.5 text-purple-600 dark:text-amber-400" />
                    <span>แสดงหมุดนี้บน "ผังแม่บทพิมพ์เขียว" ด้วย (ตัวเลือกเสริม)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    ระบบจะเทียบตำแหน่งลงผังแม่บทให้อัตโนมัติจากจุดอ้างอิง 93 อาคาร (สามารถปรับ % X/Y เองได้)
                  </p>
                </div>
              </label>

              {showOnBlueprint && (
                <div className="pl-6 space-y-2">
                  {!blueprintInBounds && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2.5 py-1.5 rounded-lg">
                      พิกัดนี้อยู่นอกขอบเขตภาพวาดผังแม่บท ระบบปรับให้อยู่ที่ขอบภาพ (คุณสามารถปรับ X/Y เองได้)
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-0.5">
                        ตำแหน่งบนผัง X (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        value={blueprintX}
                        onChange={(e) => setBlueprintX(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-purple-800 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-0.5">
                        ตำแหน่งบนผัง Y (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        value={blueprintY}
                        onChange={(e) => setBlueprintY(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-purple-800 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer transition"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 disabled:opacity-50 text-white text-xs font-bold shadow-md cursor-pointer transition"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPin className="h-3.5 w-3.5" />}
              <span>{isSaving ? 'กำลังบันทึก...' : editingPin ? 'บันทึกการแก้ไข' : 'ปักหมุดลงแผนที่'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
