import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from './api';
import type { DashboardData, NavKey, NotificationItem } from './types';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MobileNav } from './components/MobileNav';
import { OverviewView } from './views/OverviewView';
import { GitHubView } from './views/GitHubView';
import { LeetCodeView } from './views/LeetCodeView';
import { CalendarView } from './views/CalendarView';
import { AIInsightsView } from './views/AIInsightsView';
import { AutomationView } from './views/AutomationView';
import { AccountView } from './views/AccountView';

export default function App() {
  const [active, setActive] = useState<NavKey>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } catch {
      // ignore background failure
    }
  }, []);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getDashboard();
      setData(res);
      setUnreadCount(res.unread_notifications);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to reach DevSync AI backend.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadNotifications();

    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as NavKey | null;
    if (tab && ['overview', 'github', 'leetcode', 'calendar', 'ai', 'automation', 'account'].includes(tab)) {
      setActive(tab);
    }
    const oauth = params.get('oauth');
    if (oauth === 'success') {
      showToast('Connected with GitHub OAuth successfully!', 'success');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (oauth === 'error' || oauth === 'denied') {
      showToast(`GitHub OAuth ${oauth}: ${params.get('reason') || 'cancelled'}`, 'error');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loadDashboard, loadNotifications, showToast]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.sync('all', true);
      const gh = res.results.github;
      const lc = res.results.leetcode;
      if (gh?.ok && (!lc || lc.ok)) {
        showToast('All connected profiles synchronized with live data.', 'success');
      } else if (gh?.ok && lc && !lc.ok) {
        showToast(`GitHub synced. LeetCode: ${lc.status.replace('_', ' ')} — verify handle in Account Settings.`, 'error');
      } else {
        showToast(gh?.message || lc?.message || 'Sync completed with warnings.', 'error');
      }
      await Promise.all([loadDashboard(true), loadNotifications()]);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await api.markRead(id);
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllRead();
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const handleSelectNav = useCallback((key: NavKey) => {
    setActive(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const latestSync = data?.github.last_synced_at || data?.leetcode.last_synced_at || null;

  return (
    <div className="app-bg min-h-screen text-slate-100">
      <Sidebar
        active={active}
        onSelect={handleSelectNav}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        aiProvider={data?.system.ai_provider || 'data_engine'}
        dbLabel={data?.system.database || 'SQLite'}
      />

      <div className="flex min-h-screen flex-col overflow-x-hidden pb-20 lg:pb-0 lg:pl-64">
        <TopBar
          active={active}
          onOpenMobile={() => setMobileOpen(true)}
          githubStatus={data?.github.status || 'unconfigured'}
          leetcodeStatus={data?.leetcode.status || 'unconfigured'}
          lastSyncedAt={latestSync}
          syncing={syncing}
          onSync={handleSync}
          unreadCount={unreadCount}
          notifOpen={notifOpen}
          onToggleNotif={() => setNotifOpen((o) => !o)}
          notifications={notifications}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          onToast={showToast}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {loading && !data ? (
            <div className="space-y-4">
              <div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/[0.04]" />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-2xl bg-white/[0.04]" />
            </div>
          ) : error && !data ? (
            <div className="glass-card mx-auto mt-12 max-w-lg rounded-2xl p-8 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
              <h3 className="mt-3 text-base font-semibold text-white">Backend Connection Error</h3>
              <p className="mt-1.5 text-xs text-slate-400">{error}</p>
              <button
                onClick={() => loadDashboard()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </button>
            </div>
          ) : (
            data && (
              <>
                {active === 'overview' && <OverviewView data={data} onNavigate={setActive} />}
                {active === 'github' && (
                  <GitHubView
                    data={data}
                    onRefresh={() => loadDashboard(true)}
                    onToast={showToast}
                  />
                )}
                {active === 'leetcode' && (
                  <LeetCodeView
                    data={data}
                    onRefresh={() => loadDashboard(true)}
                    onToast={showToast}
                  />
                )}
                {active === 'calendar' && <CalendarView data={data} />}
                {active === 'ai' && <AIInsightsView onToast={showToast} />}
                {active === 'automation' && (
                  <AutomationView
                    onToast={showToast}
                    onNotificationsChange={loadNotifications}
                  />
                )}
                {active === 'account' && (
                  <AccountView
                    onRefresh={() => loadDashboard(true)}
                    onToast={showToast}
                  />
                )}
              </>
            )
          )}
        </main>

        <footer className="border-t border-white/[0.05] px-6 py-4 text-center text-[11px] text-slate-500">
          DevSync AI · Verified real profile data only — zero fabricated commits or submissions.
        </footer>
      </div>

      {/* Native-style Mobile Bottom Tab Bar */}
      <MobileNav
        active={active}
        onSelect={handleSelectNav}
        onOpenMore={() => setMobileOpen(true)}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-24 left-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-xl animate-slide-up sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-md ${
            toast.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
              : 'border-amber-500/40 bg-amber-950/90 text-amber-100'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
