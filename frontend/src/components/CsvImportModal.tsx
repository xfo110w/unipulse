import React, { useState, useRef } from 'react';
import {
  X, Upload, FileSpreadsheet, Download, CheckCircle2,
  AlertCircle, AlertTriangle, Loader2, Trash2
} from 'lucide-react';
import { Building, Device, DeviceBulkImportResponse } from '../types';
import { api } from '../api';
import {
  downloadDevicesCsvTemplate,
  parseDevicesCsvForPreview,
  ParsedImportPreviewRow,
} from '../utils/csvDevices';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  buildings: Building[];
  existingDevices: Device[];
  onImported: () => Promise<void> | void;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  buildings,
  existingDevices,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<ParsedImportPreviewRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<DeviceBulkImportResponse | null>(null);

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setParseError('กรุณาเลือกไฟล์นามสกุล .csv เท่านั้น');
      return;
    }

    setFileName(file.name);
    setParseError(null);
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      let text = '';
      if (reader.result instanceof ArrayBuffer) {
        const bytes = new Uint8Array(reader.result);
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
          // Fallback for Thai ANSI CSV saved directly by Microsoft Excel (Windows-874 / TIS-620)
          text = new TextDecoder('windows-874').decode(bytes);
        }
      } else if (typeof reader.result === 'string') {
        text = reader.result;
      }
      const { rows, headerError } = parseDevicesCsvForPreview(text, buildings, existingDevices);
      if (headerError) {
        setParseError(headerError);
        setPreviewRows([]);
      } else {
        setPreviewRows(rows);
      }
    };
    reader.onerror = () => {
      setParseError('ไม่สามารถอ่านไฟล์ได้ กรุณาลองใหม่อีกครั้ง');
    };
    reader.readAsArrayBuffer(file);
  };

  const handleReset = () => {
    setFileName('');
    setPreviewRows([]);
    setParseError(null);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validCount = previewRows.filter((r) => r.validationStatus === 'valid').length;
  const dupCount = previewRows.filter((r) => r.validationStatus === 'duplicate').length;
  const errCount = previewRows.filter((r) => r.validationStatus === 'error').length;
  const importableRows = previewRows.filter(
    (r) => r.validationStatus === 'valid' || (!skipDuplicates && r.validationStatus === 'duplicate')
  );

  const handleConfirmImport = async () => {
    if (importableRows.length === 0 || isImporting) return;
    setIsImporting(true);
    setParseError(null);
    try {
      const CHUNK_SIZE = 500;
      const allData = importableRows.map((r) => r.data);
      const aggregated: DeviceBulkImportResponse = {
        total_rows: 0,
        created_count: 0,
        skipped_count: 0,
        failed_count: 0,
        errors: [],
      };

      for (let i = 0; i < allData.length; i += CHUNK_SIZE) {
        const chunk = allData.slice(i, i + CHUNK_SIZE);
        const res = await api.bulkImportDevices(chunk, skipDuplicates);
        aggregated.total_rows += res.total_rows;
        aggregated.created_count += res.created_count;
        aggregated.skipped_count += res.skipped_count;
        aggregated.failed_count += res.failed_count;
        aggregated.errors.push(...res.errors);
      }

      setImportResult(aggregated);
      if (aggregated.created_count > 0) {
        await onImported();
      }
    } catch (err: any) {
      setParseError(err.message || 'นำเข้าข้อมูลไม่สำเร็จ');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#140e26] border border-slate-200 dark:border-purple-900/60 rounded-2xl max-w-4xl w-full shadow-2xl h-[86vh] max-h-[760px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-purple-900/60 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-amber-300 border border-purple-200 dark:border-amber-400/30">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                นำเข้าอุปกรณ์จากไฟล์ CSV (Bulk Import)
              </h2>
              <p className="text-xs text-slate-500 dark:text-purple-200/70">
                รองรับไฟล์ Template และไฟล์ที่ Export ออกจากระบบ (ทั้ง UTF-8 และ Excel ภาษาไทย Windows-874)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-purple-300 dark:hover:text-white dark:hover:bg-purple-900/50 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4 space-y-4">
          {/* Template Download Banner */}
          <div className="p-3.5 rounded-xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-purple-900 dark:text-purple-200 space-y-0.5">
              <div className="font-bold">ยังไม่เคยเตรียมไฟล์ CSV ใช่ไหม?</div>
              <div className="text-[11px] text-purple-800/80 dark:text-purple-300/75">
                ดาวน์โหลดไฟล์ตัวอย่างที่มีหัวคอลัมน์มาตรฐาน (SNMP v2c, SNMP v3 USM, PING) พร้อมรหัสอาคาร 1–110 ไปกรอกใน Excel ได้เลย
              </div>
            </div>
            <button
              type="button"
              onClick={downloadDevicesCsvTemplate}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-purple-100 text-purple-800 border border-purple-300 dark:bg-[#1e1438] dark:hover:bg-purple-900/70 dark:text-amber-300 dark:border-amber-400/30 text-xs font-semibold transition shadow-2xs shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ดาวน์โหลด CSV Template</span>
            </button>
          </div>

          {/* File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition cursor-pointer ${
              isDragging
                ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40'
                : 'border-slate-300 hover:border-purple-400 bg-slate-50/70 dark:border-purple-900/60 dark:hover:border-purple-600 dark:bg-slate-900/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <Upload className="h-8 w-8 mx-auto text-purple-600 dark:text-amber-400 mb-2" />
            {fileName ? (
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center space-x-2">
                  <span>{fileName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReset();
                    }}
                    className="p-1 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                    title="ล้างไฟล์ที่เลือก"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  คลิกหรือลากไฟล์ใหม่มาวางเพื่อเปลี่ยนไฟล์
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  คลิกเพื่อเลือกไฟล์ .csv หรือลากไฟล์มาวางที่นี่
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  บันทึกจาก Excel เป็นแบบ <strong>CSV UTF-8 (Comma delimited)</strong> เพื่อรองรับภาษาไทยสมบูรณ์
                </div>
              </div>
            )}
          </div>

          {/* Parse / API Error */}
          {parseError && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300 flex items-start space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Import Result Summary */}
          {importResult && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-700/50 space-y-2 text-xs">
              <div className="flex items-center space-x-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <span>นำเข้าข้อมูลเสร็จสิ้น!</span>
              </div>
              <div className="flex flex-wrap gap-3 text-slate-700 dark:text-slate-200">
                <span>
                  นำเข้าสำเร็จ: <strong className="text-emerald-700 dark:text-emerald-400">{importResult.created_count}</strong> เครื่อง
                </span>
                <span>•</span>
                <span>
                  ข้ามรายการซ้ำ: <strong className="text-amber-700 dark:text-amber-400">{importResult.skipped_count}</strong> เครื่อง
                </span>
                <span>•</span>
                <span>
                  ผิดพลาด: <strong className="text-rose-700 dark:text-rose-400">{importResult.failed_count}</strong> เครื่อง
                </span>
              </div>
              {importResult.errors.length > 0 && (
                <div className="mt-2 pt-2 border-t border-emerald-200/80 dark:border-emerald-800/50 max-h-32 overflow-y-auto space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {importResult.errors.map((e, i) => (
                    <div key={i}>
                      แถว {e.row} ({e.name || e.ip_address}): {e.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Preview Summary & Table */}
          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    ทั้งหมด {previewRows.length} แถว
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                    ✓ พร้อมนำเข้า {validCount}
                  </span>
                  {dupCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                      ⚠️ ซ้ำ {dupCount}
                    </span>
                  )}
                  {errCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30">
                      ✕ ผิดพลาด {errCount}
                    </span>
                  )}
                </div>

                <label className="flex items-center space-x-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded text-purple-700 focus:ring-purple-500 h-3.5 w-3.5 cursor-pointer"
                  />
                  <span>ข้ามอุปกรณ์ที่ IP (และพอร์ต) ซ้ำกับในระบบ</span>
                </label>
              </div>

              <div className="border border-slate-200 dark:border-purple-900/50 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
                    <thead className="bg-slate-50 dark:bg-[#1a1133] text-[11px] uppercase text-slate-500 dark:text-purple-300 border-b border-slate-200 dark:border-purple-900/60 sticky top-0 z-10">
                      <tr>
                        <th className="px-3 py-2.5">แถว</th>
                        <th className="px-3 py-2.5">ชื่ออุปกรณ์ / หมวดหมู่</th>
                        <th className="px-3 py-2.5">IP / พอร์ต</th>
                        <th className="px-3 py-2.5">อาคาร</th>
                        <th className="px-3 py-2.5">วิธีตรวจ</th>
                        <th className="px-3 py-2.5">ผลตรวจสอบ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewRows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            row.validationStatus === 'error'
                              ? 'bg-rose-50/60 dark:bg-rose-950/20'
                              : row.validationStatus === 'duplicate'
                              ? 'bg-amber-50/50 dark:bg-amber-950/15'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }
                        >
                          <td className="px-3 py-2 font-mono text-slate-400">#{row.rowNumber}</td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-900 dark:text-white">{row.data.name || '—'}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {row.data.category}
                              {row.data.asset_number ? ` • ${row.data.asset_number}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono">
                            <span>{row.data.ip_address || '—'}</span>
                            {row.data.port != null && (
                              <span className="text-slate-400">:{row.data.port}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 truncate max-w-[180px]" title={row.buildingLabel}>
                            {row.buildingLabel}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {row.data.check_type === 'SNMP'
                              ? row.data.snmp_version === 'v3'
                                ? `SNMP v3 (${row.data.snmp_security_level})`
                                : 'SNMP v2c'
                              : row.data.check_type}
                          </td>
                          <td className="px-3 py-2">
                            {row.validationStatus === 'valid' ? (
                              <span className="inline-flex items-center space-x-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>{row.message}</span>
                              </span>
                            ) : row.validationStatus === 'duplicate' ? (
                              <span className="inline-flex items-center space-x-1 text-amber-700 dark:text-amber-400 font-semibold">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>{row.message}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 text-rose-700 dark:text-rose-400 font-semibold">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>{row.message}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-purple-900/50 bg-slate-50/80 dark:bg-[#160e2b] flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-purple-300/70 hidden sm:block">
            อุปกรณ์ที่นำเข้าจะเริ่มถูกตรวจสอบสถานะอัตโนมัติในรอบถัดไป (ภายใน 5 วินาที)
          </div>
          <div className="flex items-center space-x-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 dark:bg-[#1b1233] dark:hover:bg-[#281a4b] dark:text-purple-200 dark:border-purple-900/50 text-xs font-semibold transition cursor-pointer"
            >
              {importResult ? 'ปิดหน้าต่าง' : 'ยกเลิก'}
            </button>
            {!importResult && (
              <button
                type="button"
                disabled={importableRows.length === 0 || isImporting}
                onClick={handleConfirmImport}
                className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-amber-200 border border-amber-400/50 text-xs font-bold shadow-md transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                    <span>กำลังนำเข้าข้อมูล...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5 text-amber-300" />
                    <span>นำเข้าอุปกรณ์ ({importableRows.length} รายการ)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
