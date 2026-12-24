import React, { useState, useEffect } from 'react';
import {
  Sliders, Send, CheckCircle2, AlertCircle, Terminal, HelpCircle,
  ExternalLink, ShieldCheck, FileCode, KeyRound, Lock, Activity,
  ArrowUpRight, RefreshCw, Globe, Clock, Users
} from 'lucide-react';
import { api } from '../api';
import { SystemSettingsOverview, UserRole } from '../types';

interface SettingsViewProps {
  canEdit?: boolean;
  userRole?: UserRole;
  onNavigateTab?: (tab: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  canEdit = true,
  userRole,
  onNavigateTab,
}) => {
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [overview, setOverview] = useState<SystemSettingsOverview | null>(null);
  const [guideTab, setGuideTab] = useState<'telegram' | 'sso' | 'security'>('telegram');

  const [testingTelegram, setTestingTelegram] = useState(false);
  const [testingSso, setTestingSso] = useState(false);
  const [testResult, setTestResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadConfig = async () => {
    try {
      setLoadingConfig(true);
      setLoadError(null);
      const data = await api.getSystemSettingsOverview();
      setOverview(data);
    } catch (err: any) {
      console.error('Error loading system settings overview:', err);
      setLoadError(err?.message || 'ไม่สามารถโหลดข้อมูลการตั้งค่าระบบได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoadingConfig(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .getSystemSettingsOverview()
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
          setLoadError(null);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          console.error('Error loading system settings overview:', err);
          setLoadError(err?.message || 'ไม่สามารถโหลดข้อมูลการตั้งค่าระบบได้ กรุณาลองใหม่อีกครั้ง');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTestTelegram = async () => {
    setTestResult(null);
    setTestingTelegram(true);
    try {
      const res = await api.testNotification();
      setTestResult({ type: 'success', message: res.message });
      await loadConfig();
    } catch (err: any) {
      setTestResult({ type: 'error', message: err.message || 'เกิดข้อผิดพลาดในการส่งข้อความทดสอบ' });
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleTestSso = async () => {
    setTestResult(null);
    setTestingSso(true);
    try {
      const res = await api.testSsoConnection();
      setTestResult({ type: 'success', message: res.message });
      await loadConfig();
    } catch (err: any) {
      setTestResult({ type: 'error', message: err.message || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ BRU SSO ได้' });
    } finally {
      setTestingSso(false);
    }
  };

  const isSuperAdmin = userRole === 'SUPER_ADMIN';

  return (
    <div className="space-y-6">
      {/* Header - BRU Themed */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center space-x-2.5">
            <Sliders className="h-6 w-6 text-purple-700 dark:text-amber-400 shrink-0" />
            <span>ตั้งค่าและสถานะระบบ — มหาวิทยาลัยราชภัฏบุรีรัมย์</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-purple-200/70 mt-1">
            ภาพรวมการตั้งค่า Telegram Bot, BRU SSO, Super Admin และค่ามาตรฐานการเฝ้าระวังจากไฟล์{' '}
            <code className="text-purple-700 dark:text-amber-300 font-mono font-medium">.env</code> ของเซิร์ฟเวอร์
          </p>
        </div>

        <button
          type="button"
          onClick={loadConfig}
          disabled={loadingConfig}
          className="inline-flex items-center space-x-1.5 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 dark:bg-[#17102e] dark:hover:bg-[#251947] dark:text-purple-200 dark:border-purple-900/60 text-xs font-semibold transition shadow-xs cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingConfig ? 'animate-spin text-purple-600 dark:text-amber-400' : ''}`} />
          <span>โหลดสถานะ .env ใหม่</span>
        </button>
      </div>

      {/* Load Error Banner */}
      {loadError && (
        <div className="p-4 rounded-2xl border bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:border-rose-500/50 dark:text-rose-300 flex items-center space-x-3 shadow-xs">
          <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="text-sm font-medium">{loadError}</span>
        </div>
      )}

      {/* Test Result Toast */}
      {testResult && (
        <div
          className={`p-4 rounded-2xl border flex items-center space-x-3 shadow-xs ${
            testResult.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-500/50 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:border-rose-500/50 dark:text-rose-300'
          }`}
        >
          {testResult.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span className="text-sm font-medium">{testResult.message}</span>
        </div>
      )}

      {/* 1. Telegram Alert Channel Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs dark:bg-slate-800/60 dark:border-slate-700/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center space-x-3.5">
            <div className="h-12 w-12 rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-400 flex items-center justify-center font-bold text-lg shadow-inner shrink-0">
              TG
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-lg">Telegram Alert Channel</h3>
                {loadingConfig ? (
                  <span className="text-xs bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-full">
                    กำลังโหลด...
                  </span>
                ) : overview?.telegram.configured ? (
                  <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30 px-2.5 py-0.5 rounded-full font-semibold flex items-center space-x-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>พร้อมใช้งาน (Configured)</span>
                  </span>
                ) : (
                  <span className="text-xs bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full font-semibold">
                    ยังไม่ได้ตั้งค่าใน .env
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ช่องทางแจ้งเตือนหลักเมื่ออุปกรณ์ขัดข้อง (OFFLINE) หรือกลับมาออนไลน์ (RECOVERED)
              </p>
            </div>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleTestTelegram}
              disabled={testingTelegram}
              className="flex items-center justify-center space-x-2 bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-800 disabled:bg-slate-400 text-amber-200 border border-purple-600 font-semibold py-2.5 px-5 rounded-xl text-xs sm:text-sm transition shadow-md cursor-pointer whitespace-nowrap self-start md:self-auto"
            >
              <Send className="h-4 w-4" />
              <span>{testingTelegram ? 'กำลังส่งข้อความ...' : 'ทดสอบส่งการแจ้งเตือน Telegram'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5">
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl dark:bg-slate-900/60 dark:border-slate-700/50">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Telegram Bot Token</span>
            <div className="font-mono text-sm text-purple-800 dark:text-sky-300 truncate font-semibold">
              {overview?.telegram.bot_token_masked || (
                <span className="text-slate-400 text-xs italic">ยังไม่ได้ระบุใน .env</span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">TELEGRAM_BOT_TOKEN (Masked)</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl dark:bg-slate-900/60 dark:border-slate-700/50">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Target Chat ID</span>
            <div className="font-mono text-sm text-purple-800 dark:text-sky-300 truncate font-semibold">
              {overview?.telegram.chat_id || (
                <span className="text-slate-400 text-xs italic">ยังไม่ได้ระบุใน .env</span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">TELEGRAM_CHAT_ID (แชต / กลุ่ม)</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl dark:bg-slate-900/60 dark:border-slate-700/50">
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">แหล่งที่มาของการตั้งค่า</span>
            <div className="flex items-center space-x-1.5 text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
              <FileCode className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>ไฟล์ .env ของระบบ</span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">ปลอดภัย ไม่เปิดเผยคีย์จริงผ่านเว็บ</span>
          </div>
        </div>
      </div>

      {/* 2 & 3. BRU SSO + Super Admin & Access Control (2-Column Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2. BRU SSO Authentication Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs dark:bg-slate-800/60 dark:border-slate-700/80 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/60">
              <div className="flex items-center space-x-3">
                <div className="h-11 w-11 rounded-2xl bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white text-base">BRU SSO Authentication</h3>
                    {loadingConfig ? (
                      <span className="text-[11px] bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full">
                        กำลังโหลด...
                      </span>
                    ) : overview?.sso.configured ? (
                      <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                        เชื่อมต่อแล้ว
                      </span>
                    ) : (
                      <span className="text-[11px] bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30 px-2 py-0.5 rounded-full font-semibold">
                        ยังไม่ได้ตั้งค่า Key
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ยืนยันตัวตนบุคลากรและผู้ดูแลผ่านระบบ SSO มรภ.บุรีรัมย์
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 text-xs">
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500 dark:text-slate-400 flex items-center space-x-1.5 shrink-0">
                  <Globe className="h-3.5 w-3.5 text-purple-600 dark:text-amber-400" />
                  <span>SSO Login URL</span>
                </span>
                <span className="font-mono text-slate-800 dark:text-sky-300 truncate font-medium">
                  {overview?.sso.login_url || '—'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">BRU SSO API Key</span>
                <span className="font-mono text-purple-800 dark:text-amber-300 font-semibold">
                  {overview?.sso.api_key_masked || (
                    <span className="text-slate-400 italic font-sans font-normal">ยังไม่ได้กำหนด</span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">SSL Verification</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                    {overview?.sso.verify_ssl ? 'เปิดตรวจสอบ SSL' : 'ปิด (Internal CA)'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Offline Login Mode</span>
                  <span
                    className={`font-semibold mt-0.5 block ${
                      overview?.sso.allow_offline_login
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {overview?.sso.allow_offline_login ? 'เปิดอยู่ (โหมดทดสอบ)' : 'ปิดอยู่ (ปลอดภัย)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="pt-2">
              <button
                type="button"
                onClick={handleTestSso}
                disabled={testingSso}
                className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950/50 dark:hover:bg-purple-900/60 dark:text-amber-300 dark:border-purple-800/70 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testingSso ? 'animate-spin' : ''}`} />
                <span>{testingSso ? 'กำลังทดสอบเชื่อมต่อ BRU SSO...' : 'ทดสอบการเชื่อมต่อเซิร์ฟเวอร์ BRU SSO'}</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Super Admin & Security Card */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs dark:bg-slate-800/60 dark:border-slate-700/80 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/60">
              <div className="flex items-center space-x-3">
                <div className="h-11 w-11 rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white text-base">Super Admin & Access Control</h3>
                    <span className="text-[11px] bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-900/50 dark:text-amber-300 dark:border-amber-400/30 px-2 py-0.5 rounded-full font-semibold">
                      Strict Allowlist
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    ควบคุมสิทธิ์ผู้ใช้งานด้วย JWT Token และรายชื่ออนุญาต (RBAC)
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center space-x-1.5">
                    <Users className="h-3.5 w-3.5 text-purple-600 dark:text-amber-400" />
                    <span>Super Admin ตั้งต้น (.env)</span>
                  </span>
                  <span className="font-bold text-purple-800 dark:text-amber-300 font-mono">
                    {overview?.security.super_admin_count ?? 0} บัญชี
                  </span>
                </div>
                {isSuperAdmin && overview && overview.security.super_admin_users.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {overview.security.super_admin_users.map((uname) => (
                      <span
                        key={uname}
                        className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-900/60 dark:text-amber-200 dark:border-amber-400/30 font-mono text-[11px]"
                      >
                        <Lock className="h-2.5 w-2.5" />
                        <span>{uname}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>อายุเซสชัน (JWT)</span>
                  </span>
                  <span className="font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
                    {overview?.security.jwt_expire_hours ?? 24} ชั่วโมง
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Agent Telemetry Key</span>
                  <span
                    className={`font-semibold mt-0.5 block ${
                      overview?.security.agent_api_key_configured
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {overview?.security.agent_api_key_configured ? 'เปิดใช้งาน (Protected)' : 'ไม่ได้กำหนด (Open)'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
                <span className="text-slate-500 dark:text-slate-400">JWT Signing Secret</span>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  {overview?.security.jwt_secret_source || '—'}
                </span>
              </div>
            </div>
          </div>

          {isSuperAdmin && onNavigateTab && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigateTab('users')}
                className="w-full flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-800 hover:to-purple-900 text-amber-200 border border-purple-600 text-xs font-semibold transition shadow-sm cursor-pointer"
              >
                <span>ไปหน้าจัดการสิทธิ์ผู้ใช้ (Users Allowlist)</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. Monitoring Defaults Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs dark:bg-slate-800/60 dark:border-slate-700/80">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Activity className="h-4 w-4 text-purple-700 dark:text-amber-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
              ค่ามาตรฐานระบบเฝ้าระวัง (Monitoring Defaults ใน .env)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">Read-Only</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">รอบตรวจเริ่มต้น</span>
            <span className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
              {overview?.monitoring.default_check_interval ?? 30} วินาที
            </span>
            <span className="text-[10px] text-slate-400 font-mono">DEFAULT_CHECK_INTERVAL</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">ดับติดกันกี่รอบจึงแจ้งเตือน</span>
            <span className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5 block">
              {overview?.monitoring.alert_consecutive_failures ?? 2} รอบ
            </span>
            <span className="text-[10px] text-slate-400 font-mono">ALERT_CONSECUTIVE_FAILURES</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Ping / Port & SNMP Timeout</span>
            <span className="text-lg font-bold font-mono text-purple-800 dark:text-sky-300 mt-0.5 block">
              {overview?.monitoring.ping_timeout ?? 2.0}s / {overview?.monitoring.port_timeout ?? 2.5}s
            </span>
            <span className="text-[10px] text-slate-400 font-mono">PING / PORT_TIMEOUT</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">HTTP Endpoint Timeout</span>
            <span className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 block">
              {overview?.monitoring.http_timeout ?? 3.5}s
            </span>
            <span className="text-[10px] text-slate-400 font-mono">HTTP_TIMEOUT</span>
          </div>
        </div>
      </div>

      {/* Tabbed .env Configuration Guide */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs dark:bg-slate-800/40 dark:border-slate-700/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <HelpCircle className="h-5 w-5 text-purple-700 dark:text-sky-400" />
            <span>คู่มือการตั้งค่าไฟล์ .env</span>
          </h3>

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setGuideTab('telegram')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                guideTab === 'telegram'
                  ? 'bg-purple-700 text-amber-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Telegram Bot
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('sso')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                guideTab === 'sso'
                  ? 'bg-purple-700 text-amber-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              BRU SSO
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('security')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                guideTab === 'security'
                  ? 'bg-purple-700 text-amber-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Super Admin & JWT
            </button>
          </div>
        </div>

        {guideTab === 'telegram' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <span className="text-purple-800 dark:text-sky-400 font-bold block mb-1.5">ขั้นตอนที่ 1: สร้าง Bot Token</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  เปิด Telegram ค้นหาบอท <strong className="text-slate-900 dark:text-white">@BotFather</strong> พิมพ์{' '}
                  <code className="text-purple-700 dark:text-sky-300">/newbot</code> ตั้งชื่อบอทเพื่อรับรหัส <strong>HTTP API Token</strong>
                </p>
              </div>
              <div className="mt-3 text-[11px] text-slate-500">
                ตัวอย่าง: <code className="text-slate-600 dark:text-slate-400">123456789:ABCdefGHI...</code>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <span className="text-purple-800 dark:text-sky-400 font-bold block mb-1.5">ขั้นตอนที่ 2: หา Chat / Group ID</span>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  ดึง Chat ID ส่วนตัวหรือกลุ่มเจ้าหน้าที่ช่างเทคนิคผ่านบอท{' '}
                  <strong className="text-slate-900 dark:text-white">@userinfobot</strong> หรือ{' '}
                  <strong className="text-slate-900 dark:text-white">@RawDataBot</strong>
                </p>
              </div>
              <div className="mt-3 text-[11px] text-slate-500">
                กลุ่ม Telegram มักขึ้นต้นด้วยลบ เช่น <code className="text-slate-600 dark:text-slate-400">-100123456789</code>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <span className="text-purple-800 dark:text-sky-400 font-bold block mb-1.5">ขั้นตอนที่ 3: ระบุในไฟล์ .env</span>
                <div className="font-mono text-[11px] bg-white dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-purple-900 dark:text-sky-300 font-medium">
                  TELEGRAM_BOT_TOKEN=...<br />
                  TELEGRAM_CHAT_ID=-100...
                </div>
              </div>
              <div className="mt-3 text-[11px] text-slate-500">
                บันทึกไฟล์แล้วกดปุ่มทดสอบส่งข้อความด้านบนได้ทันที
              </div>
            </div>
          </div>
        )}

        {guideTab === 'sso' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 space-y-2">
              <span className="text-purple-800 dark:text-amber-300 font-bold block">ตัวแปรสำหรับเชื่อมต่อ BRU SSO ในไฟล์ .env</span>
              <div className="font-mono text-[11px] bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-purple-900 dark:text-sky-300 leading-relaxed">
                BRU_SSO_API_KEY=your_api_key<br />
                BRU_SSO_LOGIN_URL=https://sso.bru.ac.th/api/login<br />
                BRU_SSO_VERIFY_SSL=false<br />
                ALLOW_OFFLINE_LOGIN=false
              </div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 space-y-2">
              <span className="text-purple-800 dark:text-amber-300 font-bold block">หลักการทำงาน & ความปลอดภัย</span>
              <ul className="text-slate-600 dark:text-slate-400 list-disc list-inside space-y-1.5 leading-relaxed">
                <li>ระบบส่งชื่อผู้ใช้และรหัสผ่านไปตรวจสอบกับเซิร์ฟเวอร์ BRU SSO โดยตรง ไม่มีการเก็บรหัสผ่านผู้ใช้ในฐานข้อมูล</li>
                <li>ตั้งค่า <code>ALLOW_OFFLINE_LOGIN=false</code> ไว้เสมอในระบบจริงเพื่อป้องกันการเข้าสู่ระบบโดยไม่ผ่าน SSO</li>
                <li>ห้ามนำไฟล์ <code>.env</code> ขึ้น Git (ใช้ <code>.env.example</code> เป็นไฟล์แม่แบบเท่านั้น)</li>
              </ul>
            </div>
          </div>
        )}

        {guideTab === 'security' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 space-y-2">
              <span className="text-purple-800 dark:text-amber-300 font-bold block">ตัวแปรควบคุมสิทธิ์และเซสชันในไฟล์ .env</span>
              <div className="font-mono text-[11px] bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-purple-900 dark:text-sky-300 leading-relaxed">
                SUPER_ADMIN_USERS=user1,user2<br />
                JWT_EXPIRE_HOURS=24<br />
                JWT_SECRET_KEY=<br />
                AGENT_API_KEY=
              </div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 dark:bg-slate-900/80 dark:border-slate-800 space-y-2">
              <span className="text-purple-800 dark:text-amber-300 font-bold block">คำแนะนำการตั้งค่า</span>
              <ul className="text-slate-600 dark:text-slate-400 list-disc list-inside space-y-1.5 leading-relaxed">
                <li><strong>SUPER_ADMIN_USERS:</strong> รายชื่อบัญชีตั้งต้นที่มีสิทธิ์สูงสุดและไม่สามารถถูกลบหรือลดสิทธิ์ผ่านหน้าเว็บได้</li>
                <li><strong>JWT_EXPIRE_HOURS:</strong> ระยะเวลาหมดอายุเซสชัน (เช่น <code>24</code> ชม. หรือ <code>168</code> ชม. สำหรับจอมอนิเตอร์)</li>
                <li><strong>AGENT_API_KEY:</strong> ตั้งค่าเพื่อยืนยันตัวตนของสคริปต์ <code>lab_pc_agent.py</code> ผ่านพารามิเตอร์ <code>--api-key</code></li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* System Information & API Docs */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs dark:bg-slate-900/80 dark:border-slate-800">
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-900 dark:text-white">Campus Equipment &amp; Infrastructure Monitoring System</span>
            <span className="text-xs bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 px-2 py-0.5 rounded">v1.0.0</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            License: MIT Open Source • Backend: Python FastAPI + APScheduler • Auth: BRU SSO + JWT RBAC • Alerts: Telegram Bot
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <a
            href="/docs"
            target="_blank"
            rel="noreferrer"
            className="flex items-center space-x-2 bg-slate-100 hover:bg-purple-100 text-purple-900 border border-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl text-xs font-medium transition cursor-pointer"
          >
            <Terminal className="h-3.5 w-3.5 text-purple-700 dark:text-sky-400" />
            <span>Interactive API Docs (Swagger)</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
