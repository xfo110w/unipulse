import React, { useState } from 'react';
import { Activity, Server, AlertTriangle, Building2, Sliders, ShieldCheck } from 'lucide-react';
import { DashboardStats, UserRole } from '../types';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  stats: DashboardStats | null;
  userRole?: UserRole;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  stats,
  userRole,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const navItems = [
    { id: 'dashboard', label: 'ภาพรวม', en: 'Dashboard', icon: Activity },
    { id: 'campus', label: 'ผังอาคาร', en: 'Campus', icon: Building2 },
    { id: 'devices', label: 'อุปกรณ์', en: 'Devices', icon: Server, badge: stats?.total_devices },
    {
      id: 'incidents',
      label: 'เหตุการณ์',
      en: 'Incidents',
      icon: AlertTriangle,
      badge: stats?.open_incidents_count,
      alert: (stats?.open_incidents_count || 0) > 0,
    },
    { id: 'settings', label: 'ตั้งค่า & Telegram', en: 'Settings', icon: Sliders },
    ...(userRole === 'SUPER_ADMIN'
      ? [{ id: 'users', label: 'จัดการสิทธิ์ผู้ใช้', en: 'Users', icon: ShieldCheck }]
      : []),
  ];

  return (
    <>
      {/* Desktop / Tablet Vertical Icon-Only Sidebar */}
      <aside
        aria-label="เมนูหลัก"
        className="hidden sm:flex sticky top-[58px] self-start h-[calc(100vh-58px)] w-16 shrink-0 z-30 flex-col items-center py-4 gap-2 bg-white/95 dark:bg-[#0f0a1c]/95 border-r border-purple-100 dark:border-purple-900/40 backdrop-blur-md shadow-xs transition-colors duration-200"
      >
        <nav className="flex flex-col items-center gap-2.5 w-full px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            const isHovered = hoveredId === item.id;
            const tooltipText = item.en ? `${item.label} (${item.en})` : item.label;

            return (
              <div
                key={item.id}
                className="relative group flex items-center justify-center w-full"
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
              >
                {/* Active Left Accent Indicator */}
                {isActive && (
                  <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-gradient-to-b from-purple-600 to-amber-400" />
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setHoveredId(null);
                    setCurrentTab(item.id);
                  }}
                  aria-label={tooltipText}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-11 w-11 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-br from-purple-700 to-purple-800 text-amber-200 border border-purple-600 shadow-md shadow-purple-700/20 dark:from-purple-800 dark:to-purple-900 dark:text-amber-300 dark:border-amber-400/50 dark:shadow-[0_0_14px_rgba(245,158,11,0.22)]'
                      : 'text-slate-500 hover:text-purple-800 hover:bg-purple-50 dark:text-purple-300/75 dark:hover:text-amber-200 dark:hover:bg-purple-950/70 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                      item.alert
                        ? 'text-amber-500 animate-bounce'
                        : isActive
                        ? 'text-amber-300'
                        : 'text-purple-700 dark:text-purple-300/80'
                    }`}
                  />

                  {/* Small Corner Badge */}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono flex items-center justify-center border shadow-xs ${
                        item.alert
                          ? 'bg-rose-500 text-white border-white dark:border-[#0f0a1c] animate-pulse'
                          : isActive
                          ? 'bg-amber-400 text-purple-950 border-purple-700'
                          : 'bg-purple-600 text-white border-white dark:bg-purple-800 dark:text-amber-200 dark:border-[#0f0a1c]'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </button>

                {/* Hover Tooltip (Right Side — hides immediately on click or mouse leave) */}
                <div
                  role="tooltip"
                  className={`pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 z-50 transition-all duration-150 whitespace-nowrap ${
                    isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'
                  }`}
                >
                  <div className="relative bg-slate-900/95 dark:bg-[#1d1338] text-white border border-purple-500/35 shadow-xl rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md">
                    <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rotate-45 bg-slate-900/95 dark:bg-[#1d1338] border-l border-b border-purple-500/35" />
                    <span>{item.label}</span>
                    {item.en && <span className="text-[11px] text-purple-200/80 font-normal">({item.en})</span>}
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                          item.alert ? 'bg-rose-500 text-white' : 'bg-purple-700/80 text-amber-200'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Bottom Icon-Only Navigation Bar */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around bg-white/95 dark:bg-[#0f0a1c]/95 border-t border-purple-100 dark:border-purple-900/50 py-1.5 px-2 backdrop-blur-md shadow-lg"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          const tooltipText = item.en ? `${item.label} (${item.en})` : item.label;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentTab(item.id)}
              title={tooltipText}
              aria-label={tooltipText}
              className={`relative h-10 w-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-br from-purple-700 to-purple-800 text-amber-200 shadow-sm'
                  : 'text-slate-500 hover:text-purple-800 dark:text-purple-300/80'
              }`}
            >
              <Icon className={`h-5 w-5 ${item.alert ? 'text-amber-500 animate-bounce' : isActive ? 'text-amber-300' : ''}`} />
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold font-mono flex items-center justify-center ${
                    item.alert ? 'bg-rose-500 text-white animate-pulse' : 'bg-purple-600 text-white'
                  }`}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
};
