import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Play, Save, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { AutomationConfig, NotificationItem, SyncLogItem } from '../types';
import { EmptyState, GlassCard, formatRelativeTime } from '../components/ui';

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
      <div>
        <p className="text-xs font-semibold text-white">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-slate-700'
        }`}
        aria-pressed={checked}
      >
        <span
          className={`block h-4.5 w-4.5 translate-y-0 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
    </div>
  );
}

export function AutomationView({
  onToast,
  onNotificationsChange,
}: {
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onNotificationsChange: () => void;
}) {
  const [cfg, setCfg] = useState<AutomationConfig | null>(null);
  const [logs, setLogs] = useState<SyncLogItem[]>([]);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);

  const load = async () => {
    try {
      const [aRes, lRes, nRes] = await Promise.all([
        api.getAutomation(),
        api.getSyncLogs(),
        api.getNotifications(),
      ]);
      setCfg(aRes.settings);
      setLogs(lRes.logs);
      setNotifs(nRes.notifications);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Failed to load automation settings', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!cfg) return;
    setSaving(true);
    try {
      const res = await api.updateAutomation(cfg);
      setCfg(res.settings);
      onToast('Automation rules saved.', 'success');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRunChecks = async () => {
    setRunning(true);
    try {
      const res = await api.runAutomationChecks();
      onToast(`Generated ${res.generated_count} real-data report/alert item(s).`, 'success');
      await load();
      onNotificationsChange();
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Automation run failed', 'error');
    } finally {
      setRunning(false);
    }
  };

  if (!cfg) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white/[0.04]" />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Integrity note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          Automation only tracks, reports, and reminds based on <strong>genuine user activity</strong>. DevSync AI never fabricates commits, contributions, or automatic LeetCode submissions.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Automation Controls */}
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Smart Automation Rules</h3>
              <p className="text-xs text-slate-400">Powered by APScheduler background jobs</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleRunChecks}
                disabled={running}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {running ? 'Running…' : 'Run Reports'}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <Toggle
              label="Scheduled Profile Synchronization"
              description="Periodically pull updated GitHub & LeetCode stats within rate limits."
              checked={cfg.sync_enabled}
              onChange={(v) => setCfg({ ...cfg, sync_enabled: v })}
            />
            <Toggle
              label="Daily Progress Reports & Reminders"
              description="Generate a verified end-of-day coding summary against your daily goals."
              checked={cfg.daily_reminder_enabled}
              onChange={(v) => setCfg({ ...cfg, daily_reminder_enabled: v })}
            />
            <Toggle
              label="Weekly Performance Summaries"
              description="Compare your last 7 days against the prior week."
              checked={cfg.weekly_summary_enabled}
              onChange={(v) => setCfg({ ...cfg, weekly_summary_enabled: v })}
            />
            <Toggle
              label="Notify When Activity Decreases"
              description="Trigger a consistency alert when weekly coding volume drops sharply."
              checked={cfg.notify_on_decrease}
              onChange={(v) => setCfg({ ...cfg, notify_on_decrease: v })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">Sync Interval (hours)</span>
              <input
                type="number"
                min={1}
                max={72}
                value={cfg.sync_interval_hours}
                onChange={(e) => setCfg({ ...cfg, sync_interval_hours: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Inactivity Alert (days)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={cfg.inactivity_alert_days}
                onChange={(e) => setCfg({ ...cfg, inactivity_alert_days: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Stale Repo Alert (days)</span>
              <input
                type="number"
                min={7}
                max={365}
                value={cfg.repo_stale_alert_days}
                onChange={(e) => setCfg({ ...cfg, repo_stale_alert_days: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Reminder Time (UTC)</span>
              <input
                type="time"
                value={cfg.daily_reminder_time}
                onChange={(e) => setCfg({ ...cfg, daily_reminder_time: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Daily GitHub Goal</span>
              <input
                type="number"
                min={1}
                max={50}
                value={cfg.daily_goal_github}
                onChange={(e) => setCfg({ ...cfg, daily_goal_github: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">Daily LeetCode Goal</span>
              <input
                type="number"
                min={1}
                max={30}
                value={cfg.daily_goal_leetcode}
                onChange={(e) => setCfg({ ...cfg, daily_goal_leetcode: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-white outline-none focus:border-blue-500"
              />
            </label>
          </div>
        </GlassCard>

        {/* Generated Reports Feed */}
        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Reports &amp; Reminders Feed</h3>
            <Bell className="h-4 w-4 text-violet-400" />
          </div>
          {notifs.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No reports yet"
              description="Click 'Run Reports' to generate today's verified activity report, weekly summary, and repo update reminders."
            />
          ) : (
            <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
              {notifs.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.severity === 'warning'
                      ? 'border-amber-500/25 bg-amber-500/[0.06]'
                      : n.severity === 'success'
                      ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                      : 'border-white/[0.07] bg-white/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{n.title}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">{formatRelativeTime(n.created_at)}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Sync Audit Logs */}
      <GlassCard>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Synchronization History</h3>
            <p className="text-xs text-slate-400">Audit trail of real API sync operations</p>
          </div>
          <CheckCircle2 className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Trigger</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Details</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {logs.map((l) => (
                <tr key={l.id} className="text-slate-300">
                  <td className="py-2.5 pr-4 font-mono capitalize text-cyan-300">{l.source}</td>
                  <td className="py-2.5 pr-4 capitalize text-slate-400">{l.trigger}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        l.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : l.status === 'partial' || l.status === 'not_found'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>
                  <td className="max-w-md truncate py-2.5 pr-4 text-slate-300">{l.message}</td>
                  <td className="py-2.5 pr-4 font-mono text-slate-400">{l.duration_ms}ms</td>
                  <td className="whitespace-nowrap py-2.5 text-slate-500">{formatRelativeTime(l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
