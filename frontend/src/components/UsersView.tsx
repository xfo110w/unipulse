import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck, UserPlus, Search, Trash2, Edit3, Lock,
  CheckCircle2, Ban, RefreshCw, X, AlertCircle, Users, KeyRound, Eye
} from 'lucide-react';
import { AuthorizedUser, UserRole } from '../types';
import { api } from '../api';
import { formatThaiDateTime } from '../utils/date';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface UsersViewProps {
  currentSsoUsername: string;
}

const ROLE_LABELS: Record<UserRole, { label: string; desc: string; badgeClass: string }> = {
  SUPER_ADMIN: {
    label: 'Super Admin',
    desc: 'ผู้ดูแลสูงสุด — จัดการสิทธิ์ผู้ใช้ และควบคุมระบบทั้งหมด',
    badgeClass:
      'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-900/60 dark:text-amber-300 dark:border-amber-400/50',
  },
  ADMIN: {
    label: 'Admin (เจ้าหน้าที่)',
    desc: 'เพิ่ม/แก้ไข/ลบอุปกรณ์ ปักหมุด GPS รับเรื่อง/ปิด Incident',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
  VIEWER: {
    label: 'Viewer (ดูอย่างเดียว)',
    desc: 'ดูภาพรวม ผังอาคาร สถานะอุปกรณ์ และประวัติได้เท่านั้น',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};

export const UsersView: React.FC<UsersViewProps> = ({ currentSsoUsername }) => {
  const [users, setUsers] = useState<AuthorizedUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  // Add/Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthorizedUser | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('ADMIN');
  const [formNote, setFormNote] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useBodyScrollLock(isModalOpen);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const data = await api.getUsers();
      setUsers(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getUsers()
      .then((data) => {
        if (!cancelled) {
          setUsers(data);
          setErrorMsg(null);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err.message || 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openAddModal = () => {
    setEditingUser(null);
    setFormUsername('');
    setFormDisplayName('');
    setFormRole('ADMIN');
    setFormNote('');
    setFormActive(true);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (u: AuthorizedUser) => {
    setEditingUser(u);
    setFormUsername(u.username);
    setFormDisplayName(u.display_name || '');
    setFormRole((u.role as UserRole) || 'ADMIN');
    setFormNote(u.note || '');
    setFormActive(u.is_active);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSuccessMsg(null);

    if (!editingUser && !formUsername.trim()) {
      setModalError('กรุณากรอกชื่อผู้ใช้ BRU SSO');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingUser) {
        const updated = await api.updateUser(editingUser.id, {
          display_name: formDisplayName.trim() || null,
          role: editingUser.is_env_super_admin ? 'SUPER_ADMIN' : formRole,
          note: formNote.trim() || null,
          is_active: editingUser.is_env_super_admin ? true : formActive,
        });
        setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        setSuccessMsg(`อัปเดตสิทธิ์ของ "${updated.username}" เรียบร้อยแล้ว`);
      } else {
        const created = await api.createUser({
          username: formUsername.trim(),
          display_name: formDisplayName.trim() || undefined,
          role: formRole,
          note: formNote.trim() || undefined,
          is_active: formActive,
        });
        setUsers((prev) => [...prev, created]);
        setSuccessMsg(`เพิ่ม "${created.username}" เข้าสู่ระบบเรียบร้อยแล้ว`);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'บันทึกข้อมูลไม่สำเร็จ');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickRoleChange = async (user: AuthorizedUser, newRole: UserRole) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await api.updateUser(user.id, { role: newRole });
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setSuccessMsg(`เปลี่ยนระดับสิทธิ์ของ "${updated.username}" เป็น ${newRole} แล้ว`);
    } catch (err: any) {
      setErrorMsg(err.message || 'เปลี่ยนสิทธิ์ไม่สำเร็จ');
    }
  };

  const handleToggleActive = async (user: AuthorizedUser) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await api.updateUser(user.id, { is_active: !user.is_active });
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setSuccessMsg(
        updated.is_active
          ? `เปิดใช้งานบัญชี "${updated.username}" แล้ว`
          : `ระงับสิทธิ์บัญชี "${updated.username}" แล้ว`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'อัปเดตสถานะไม่สำเร็จ');
    }
  };

  const handleDeleteUser = async (user: AuthorizedUser) => {
    if (!window.confirm(`ต้องการลบสิทธิ์ของบัญชี "${user.username}" ออกจากระบบใช่หรือไม่?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await api.deleteUser(user.id);
      setUsers((prev) => prev.filter((x) => x.id !== user.id));
      setSuccessMsg(`ลบบัญชี "${user.username}" ออกจากระบบแล้ว`);
    } catch (err: any) {
      setErrorMsg(err.message || 'ลบผู้ใช้งานไม่สำเร็จ');
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      u.username.toLowerCase().includes(q) ||
      (u.display_name && u.display_name.toLowerCase().includes(q)) ||
      (u.note && u.note.toLowerCase().includes(q));
    const matchRole =
      roleFilter === 'ALL' ||
      (roleFilter === 'SUSPENDED' ? !u.is_active : u.role === roleFilter);
    return matchSearch && matchRole;
  });

  const superCount = users.filter((u) => u.role === 'SUPER_ADMIN').length;
  const adminCount = users.filter((u) => u.role === 'ADMIN' && u.is_active).length;
  const viewerCount = users.filter((u) => u.role === 'VIEWER' && u.is_active).length;
  const suspendedCount = users.filter((u) => !u.is_active).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center space-x-2.5">
            <ShieldCheck className="h-6 w-6 text-purple-700 dark:text-amber-400" />
            <span>จัดการผู้มีสิทธิ์เข้าใช้งานระบบ (Super Admin)</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-purple-200/70 mt-1">
            ควบคุมสิทธิ์การเข้าสู่ระบบผ่าน BRU SSO — เข้าใช้งานได้เฉพาะบัญชีที่อยู่ในรายชื่ออนุญาต (Allowlist) นี้เท่านั้น
          </p>
        </div>

        <div className="flex items-center space-x-2.5 shrink-0">
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 dark:bg-[#17102e] dark:hover:bg-[#251947] dark:text-purple-200 dark:border-purple-900/60 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer shadow-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-purple-600 dark:text-amber-400' : ''}`} />
            <span>รีเฟรช</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="flex items-center space-x-2 bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-800 hover:to-purple-900 text-amber-200 border border-purple-600 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition shadow-md dark:shadow-purple-950/40 cursor-pointer"
          >
            <UserPlus className="h-4 w-4 text-amber-300" />
            <span>เพิ่มผู้มีสิทธิ์เข้าระบบ</span>
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200 text-xs text-purple-900 dark:bg-purple-950/30 dark:border-purple-800/60 dark:text-purple-200 flex items-start space-x-3">
        <KeyRound className="h-4 w-4 text-purple-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed">
          <div>
            <strong>หลักการทำงานของระบบสิทธิ์ (Strict BRU SSO Allowlist):</strong> ผู้ใช้ทุกคนต้องยืนยันตัวตนด้วยบัญชี <strong>BRU SSO</strong> และระบบจะอนุญาตให้เข้าใช้งานเฉพาะผู้ที่ถูกเพิ่มชื่อไว้ในหน้านี้ หรือกำหนดไว้ในตัวแปร <code className="font-mono px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/70">SUPER_ADMIN_USERS</code> ของไฟล์ <code className="font-mono px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/70">.env</code> เท่านั้น
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 dark:bg-rose-950/40 dark:border-rose-500/40 dark:text-rose-300 flex items-center space-x-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-500/40 dark:text-emerald-300 flex items-center space-x-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 dark:bg-[#150f28]/90 dark:border-purple-900/50 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-purple-200/70">
            <span>ผู้มีสิทธิ์ทั้งหมด</span>
            <Users className="h-4 w-4 text-purple-700 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{users.length}</div>
          <div className="text-[11px] text-slate-400 mt-1">บัญชีที่ลงทะเบียน</div>
        </div>

        <div className="bg-white border border-purple-200 dark:bg-[#150f28]/90 dark:border-purple-700/50 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-purple-700 dark:text-amber-300">
            <span>Super Admin</span>
            <ShieldCheck className="h-4 w-4 text-purple-700 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-800 dark:text-amber-300">{superCount}</div>
          <div className="text-[11px] text-purple-600/80 dark:text-purple-300/70 mt-1">ผู้ดูแลสิทธิ์สูงสุด</div>
        </div>

        <div className="bg-white border border-emerald-200 dark:bg-[#150f28]/90 dark:border-emerald-500/25 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
            <span>Admin (เจ้าหน้าที่)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{adminCount}</div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/70 mt-1">จัดการอุปกรณ์ & แก้ไขได้</div>
        </div>

        <div className="bg-white border border-slate-200 dark:bg-[#150f28]/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Viewer / ถูกระงับ</span>
            <Eye className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-800 dark:text-slate-200">{viewerCount}</span>
            <span className="text-xs text-slate-400">/</span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400">{suspendedCount} ระงับ</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">ดูอย่างเดียว / ปิดสิทธิ์ชั่วคราว</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 shadow-xs dark:bg-[#140e26]/90 dark:border-purple-900/50">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 dark:text-purple-300/60 absolute left-3.5 top-2.5" />
          <input
            type="text"
            placeholder="ค้นหาชื่อผู้ใช้ BRU SSO, ชื่อ-นามสกุล, หรือหมายเหตุ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-600 dark:bg-[#0f091d] dark:border-purple-900/60 dark:text-white dark:placeholder-purple-300/40 dark:focus:border-amber-400"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-purple-600 dark:bg-[#0f091d] dark:border-purple-900/60 dark:text-purple-200 dark:focus:border-amber-400 font-medium"
        >
          <option value="ALL">ทุกบทบาท ({users.length})</option>
          <option value="SUPER_ADMIN">Super Admin ({superCount})</option>
          <option value="ADMIN">Admin (เจ้าหน้าที่)</option>
          <option value="VIEWER">Viewer (ดูอย่างเดียว)</option>
          <option value="SUSPENDED">ถูกระงับสิทธิ์ ({suspendedCount})</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs dark:bg-[#140e26]/90 dark:border-purple-900/50">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700 dark:text-purple-200/90">
            <thead className="bg-slate-50 text-xs text-slate-600 uppercase tracking-wider border-b border-slate-200 dark:bg-[#1a1133] dark:text-purple-300 dark:border-purple-900/60">
              <tr>
                <th className="px-5 py-3.5">ชื่อผู้ใช้ BRU SSO</th>
                <th className="px-4 py-3.5">ชื่อแสดงผล / หมายเหตุ</th>
                <th className="px-4 py-3.5">ระดับสิทธิ์ (Role)</th>
                <th className="px-4 py-3.5">สถานะ</th>
                <th className="px-4 py-3.5">เข้าใช้งานล่าสุด</th>
                <th className="px-4 py-3.5 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 dark:text-slate-500">
                    {loading ? 'กำลังโหลดข้อมูลผู้ใช้งาน...' : 'ไม่พบรายชื่อผู้ใช้งานที่ตรงกับเงื่อนไข'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.username.toLowerCase() === currentSsoUsername.toLowerCase();
                  const isProtected = u.is_env_super_admin || isSelf;
                  const roleMeta = ROLE_LABELS[(u.role as UserRole) || 'VIEWER'] || ROLE_LABELS.VIEWER;

                  return (
                    <tr key={u.id} className="hover:bg-purple-50/40 dark:hover:bg-slate-800/40 transition">
                      {/* Username */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {u.username}
                          </span>
                          {u.is_env_super_admin && (
                            <span
                              className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30"
                              title="กำหนดจากตัวแปร SUPER_ADMIN_USERS ในไฟล์ .env"
                            >
                              <Lock className="h-2.5 w-2.5" />
                              <span>.env</span>
                            </span>
                          )}
                          {isSelf && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-900/50 dark:text-purple-200 dark:border-purple-700 font-semibold">
                              คุณ
                            </span>
                          )}
                        </div>
                        {u.added_by && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            เพิ่มโดย: <span className="font-mono">{u.added_by}</span>
                          </div>
                        )}
                      </td>

                      {/* Display name & Note */}
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {u.display_name || <span className="text-slate-400 italic">รออัปเดตเมื่อเข้าสู่ระบบ</span>}
                        </div>
                        {u.note && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{u.note}</div>
                        )}
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3.5">
                        {isProtected ? (
                          <span className={`inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg border ${roleMeta.badgeClass}`}>
                            {roleMeta.label}
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            onChange={(e) => handleQuickRoleChange(u, e.target.value as UserRole)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg border cursor-pointer focus:outline-none ${roleMeta.badgeClass}`}
                          >
                            <option value="ADMIN">Admin (เจ้าหน้าที่)</option>
                            <option value="VIEWER">Viewer (ดูอย่างเดียว)</option>
                            <option value="SUPER_ADMIN">Super Admin</option>
                          </select>
                        )}
                      </td>

                      {/* Active Status */}
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={isProtected}
                          onClick={() => handleToggleActive(u)}
                          title={
                            isProtected
                              ? 'ไม่สามารถระงับบัญชีตั้งต้นหรือบัญชีของตนเองได้'
                              : u.is_active
                              ? 'คลิกเพื่อระงับสิทธิ์ชั่วคราว'
                              : 'คลิกเพื่อเปิดใช้งานอีกครั้ง'
                          }
                          className={`inline-flex items-center space-x-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border transition ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30'
                          } ${isProtected ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer hover:opacity-80'}`}
                        >
                          {u.is_active ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                          <span>{u.is_active ? 'อนุญาต' : 'ระงับสิทธิ์'}</span>
                        </button>
                      </td>

                      {/* Last Login */}
                      <td className="px-4 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {u.last_login_at ? formatThaiDateTime(u.last_login_at) : 'ยังไม่เคยเข้าสู่ระบบ'}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="แก้ไขชื่อ / หมายเหตุ / สิทธิ์"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 transition cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isProtected}
                            onClick={() => handleDeleteUser(u)}
                            title={
                              isProtected
                                ? 'ไม่สามารถลบบัญชี .env หรือบัญชีของตนเองได้'
                                : 'ลบออกจากรายชื่อผู้มีสิทธิ์'
                            }
                            className={`p-1.5 rounded-lg border transition ${
                              isProtected
                                ? 'bg-slate-50 text-slate-300 border-slate-200 dark:bg-slate-900 dark:text-slate-700 dark:border-slate-800 cursor-not-allowed'
                                : 'bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border-slate-200 dark:bg-slate-800 dark:hover:bg-rose-600/30 dark:text-slate-400 dark:hover:text-rose-300 dark:border-slate-700 cursor-pointer'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#140e26] border border-slate-200 dark:border-purple-900/60 rounded-2xl max-w-md w-full p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-purple-900/50">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <ShieldCheck className="h-5 w-5 text-purple-700 dark:text-amber-400" />
                <span>{editingUser ? `แก้ไขข้อมูล: ${editingUser.username}` : 'เพิ่มผู้มีสิทธิ์เข้าระบบ (BRU SSO)'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4 mt-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center space-x-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ชื่อผู้ใช้ BRU SSO (Username) *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingUser)}
                  placeholder="เช่น somchai.s หรือรหัสบุคลากร/นักศึกษา"
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  ผู้ใช้จะต้องเข้าสู่ระบบด้วยรหัสผ่าน BRU SSO ของตนเอง
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ชื่อ-นามสกุล (Display Name)
                </label>
                <input
                  type="text"
                  placeholder="ระบุชื่อเรียกหรือตำแหน่ง (ถ้าเว้นว่างจะดึงจาก SSO ตอนล็อกอิน)"
                  value={formDisplayName}
                  onChange={(e) => setFormDisplayName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  ระดับสิทธิ์การใช้งาน (Role) *
                </label>
                <select
                  value={formRole}
                  disabled={Boolean(
                    editingUser &&
                      (editingUser.is_env_super_admin ||
                        editingUser.username.toLowerCase() === currentSsoUsername.toLowerCase())
                  )}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
                >
                  <option value="ADMIN">Admin — เพิ่ม/แก้ไข/ลบอุปกรณ์ และจัดการเหตุการณ์</option>
                  <option value="VIEWER">Viewer — ดูภาพรวมและผังอาคารได้อย่างเดียว</option>
                  <option value="SUPER_ADMIN">Super Admin — จัดการสิทธิ์ผู้ใช้และระบบทั้งหมด</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  หมายเหตุ / หน่วยงาน (Note)
                </label>
                <input
                  type="text"
                  placeholder="เช่น ช่างเครือข่าย ศูนย์คอมพิวเตอร์"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-purple-600 dark:focus:border-amber-400"
                />
              </div>

              <div className="flex justify-end space-x-2.5 pt-3 border-t border-slate-200 dark:border-purple-900/50">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-amber-200 text-xs font-bold shadow cursor-pointer"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : editingUser ? 'บันทึกการแก้ไข' : 'เพิ่มสิทธิ์ผู้ใช้'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
