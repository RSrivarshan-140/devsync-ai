import { Bell, CheckCheck, Menu, RefreshCw } from 'lucide-react';
import type { ConnectionStatus, NavKey, NotificationItem } from '../types';
import { StatusPill, formatRelativeTime } from './ui';
import { InstallAppButton } from './InstallAppButton';

const PAGE_TITLES: Record<NavKey, { title: string; subtitle: string }> = {
  overview: { title: 'Unified Overview', subtitle: 'Real-time GitHub & LeetCode activity command center' },
  github: { title: 'GitHub Analytics', subtitle: 'Repositories, pull requests, contributions & safe Git ops' },
  leetcode: { title: 'LeetCode Analytics', subtitle: 'Solved breakdown, contest ratings & weak-area coaching' },
  calendar: { title: 'Activity Calendar', subtitle: '365-day verified coding heatmap & consistency trends' },
  ai: { title: 'AI Insights', subtitle: 'Data-grounded analysis, weekly plans & DSA recommendations' },
  automation: { title: 'Automation Settings', subtitle: 'Scheduled sync, reminders, alerts & summary reports' },
  account: { title: 'Account Settings', subtitle: 'GitHub OAuth, LeetCode handle, security & API health' },
};

export function TopBar({
  active,
  onOpenMobile,
  githubStatus,
  leetcodeStatus,
  lastSyncedAt,
  syncing,
  onSync,
  unreadCount,
  notifOpen,
  onToggleNotif,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onToast,
}: {
  active: NavKey;
  onOpenMobile: () => void;
  githubStatus: ConnectionStatus;
  leetcodeStatus: ConnectionStatus;
  lastSyncedAt: string | null;
  syncing: boolean;
  onSync: () => void;
  unreadCount: number;
  notifOpen: boolean;
  onToggleNotif: () => void;
  notifications: NotificationItem[];
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}) {
  const meta = PAGE_TITLES[active];

  return (
    <header
      className="glass-panel sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 border-b px-3.5 py-3 sm:gap-3 sm:px-6 sm:py-3.5"
      style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))' }}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          onClick={onOpenMobile}
          className="shrink-0 rounded-xl border border-white/10 p-2 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold tracking-tight text-white sm:text-lg">{meta.title}</h2>
          <p className="hidden text-xs text-slate-400 sm:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <div className="hidden items-center gap-2 md:flex">
          <StatusPill platform="GitHub" status={githubStatus} compact />
          <StatusPill platform="LeetCode" status={leetcodeStatus} compact />
        </div>

        <span className="hidden text-[11px] text-slate-500 xl:inline">
          Synced {formatRelativeTime(lastSyncedAt)}
        </span>

        {/* Notification bell */}
        <div className="relative">
          <button
            onClick={onToggleNotif}
            className="relative rounded-xl border border-white/10 bg-white/[0.03] p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Notifications"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white shadow">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="glass-card fixed left-4 right-4 top-16 z-40 overflow-hidden rounded-2xl border border-white/15 shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
              <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                <span className="text-xs font-semibold text-white">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-400">
                    No notifications yet. Run automation checks to generate a real activity report.
                  </p>
                ) : (
                  notifications.slice(0, 12).map((n) => (
                    <button
                      key={n.id}
                      onClick={() => onMarkRead(n.id)}
                      className={`w-full px-4 py-3 text-left transition hover:bg-white/[0.04] ${
                        n.is_read ? 'opacity-65' : 'bg-blue-500/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{n.title}</span>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {formatRelativeTime(n.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{n.message}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Install as standalone app */}
        <InstallAppButton onToast={onToast} />

        {/* Manual Sync */}
        <button
          onClick={onSync}
          disabled={syncing}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow transition hover:from-blue-500 hover:to-violet-500 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing…' : 'Sync Now'}</span>
        </button>
      </div>
    </header>
  );
}
