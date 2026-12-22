import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  ExternalLink,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import type { DashboardData, ProblemRecommendation } from '../types';
import {
  EmptyState,
  GlassCard,
  StatCard,
  StatusPill,
  fmtNum,
  formatRelativeTime,
} from '../components/ui';

export function LeetCodeView({
  data,
  onRefresh,
  onToast,
}: {
  data: DashboardData;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const lc = data.leetcode;
  const [usernameInput, setUsernameInput] = useState(lc.username || '');
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<ProblemRecommendation[]>([]);

  useEffect(() => {
    setUsernameInput(lc.username || '');
  }, [lc.username]);

  useEffect(() => {
    api
      .getRecommendations()
      .then((r) => setProblems(r.problems))
      .catch(() => {});
  }, [lc.last_synced_at, lc.status]);

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setSaving(true);
    try {
      const res = await api.connectProfiles({ leetcode_username: usernameInput.trim() });
      const lcSync = res.sync.leetcode;
      if (lcSync?.ok) {
        onToast(lcSync.message, 'success');
      } else {
        onToast(lcSync?.message || 'Updated username, but profile could not be verified.', 'error');
      }
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update LeetCode username', 'error');
    } finally {
      setSaving(false);
    }
  };

  const diffData = lc.available
    ? [
        { name: 'Easy', value: lc.easy_solved ?? 0, color: '#10B981' },
        { name: 'Medium', value: lc.medium_solved ?? 0, color: '#F59E0B' },
        { name: 'Hard', value: lc.hard_solved ?? 0, color: '#F43F5E' },
      ]
    : [];

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Connection + Inline Username Updater */}
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill platform="LeetCode" status={lc.status} />
              {lc.source && (
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-mono text-slate-400">
                  Source: {lc.source}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {lc.available
                ? `Verified live data for @${lc.username} · Last synced ${formatRelativeTime(lc.last_synced_at)}`
                : lc.error || 'Enter your public LeetCode profile slug (from leetcode.com/u/<username>/).'}
            </p>
          </div>

          <form onSubmit={handleSaveUsername} className="flex w-full items-center gap-2 sm:w-auto">
            <input
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="LeetCode username"
              className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-xs text-white outline-none focus:border-violet-500 sm:w-52"
            />
            <button
              type="submit"
              disabled={saving}
              className="shrink-0 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              {saving ? 'Checking…' : 'Verify & Sync'}
            </button>
          </form>
        </div>
      </GlassCard>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Solved"
          value={lc.available ? fmtNum(lc.total_solved) : '—'}
          sublabel={lc.total_questions ? `of ${lc.total_questions.toLocaleString()} problems` : 'Unavailable'}
          icon={Code2}
          accent="violet"
          unavailable={!lc.available}
        />
        <StatCard
          label="Contest Rating"
          value={lc.contest_rating ? fmtNum(Math.round(lc.contest_rating)) : '—'}
          sublabel={
            lc.contests_attended
              ? `${lc.contests_attended} contest(s) attended`
              : lc.available
              ? 'No rated contest data'
              : 'Unavailable'
          }
          icon={Trophy}
          accent="amber"
          unavailable={!lc.contest_rating}
        />
        <StatCard
          label="Global Ranking"
          value={lc.ranking ? `#${lc.ranking.toLocaleString()}` : '—'}
          sublabel={lc.acceptance_rate ? `Acceptance: ${lc.acceptance_rate}%` : 'Ranking unavailable'}
          icon={Target}
          accent="cyan"
          unavailable={!lc.ranking}
        />
        <StatCard
          label="Submissions (30d)"
          value={lc.calendar_available ? fmtNum(lc.last_30_days) : '—'}
          sublabel={lc.calendar_available ? `${fmtNum(lc.last_7_days)} in last 7 days` : 'Calendar unavailable'}
          icon={Zap}
          accent="emerald"
          unavailable={!lc.calendar_available}
        />
      </div>

      {/* Main Content */}
      {!lc.available ? (
        <GlassCard>
          <EmptyState
            icon={AlertCircle}
            title={`LeetCode Profile ${lc.status === 'not_found' ? 'Not Found' : 'Unavailable'}`}
            description={
              lc.error ||
              'DevSync AI respects LeetCode security & rate limits and never generates fake solved counts or submissions. Verify your exact username above to connect real public statistics.'
            }
            action={
              <a
                href={`https://leetcode.com/u/${encodeURIComponent(lc.username || '')}/`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                Open leetcode.com/u/{lc.username || '<username>'}/
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            }
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Difficulty Donut */}
          <GlassCard>
            <h3 className="text-sm font-semibold text-white">Difficulty Breakdown</h3>
            <p className="mb-3 text-xs text-slate-400">Easy · Medium · Hard</p>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={diffData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4}>
                    {diffData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B132B',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Easy', solved: lc.easy_solved, total: lc.total_easy, bar: 'bg-emerald-500' },
                { label: 'Medium', solved: lc.medium_solved, total: lc.total_medium, bar: 'bg-amber-500' },
                { label: 'Hard', solved: lc.hard_solved, total: lc.total_hard, bar: 'bg-rose-500' },
              ].map((row) => {
                const pct = row.total ? Math.min(100, ((row.solved || 0) / row.total) * 100) : 0;
                return (
                  <div key={row.label}>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-mono text-slate-400">
                        {row.solved ?? 0} {row.total ? `/ ${row.total}` : ''}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Contest History */}
          <GlassCard className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-white">Contest Rating Trend</h3>
            <p className="mb-3 text-xs text-slate-400">
              {lc.contest_top_percentage
                ? `Top ${lc.contest_top_percentage}% globally`
                : 'Historical contest ratings when available from public API'}
            </p>
            {lc.contest_history.length === 0 ? (
              <EmptyState
                icon={Trophy}
                title="No contest history available"
                description="Participate in rated LeetCode contests or retry sync when secondary API rate limits reset."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lc.contest_history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="title" tick={false} axisLine={false} />
                    <YAxis domain={['auto', 'auto']} tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B132B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Line type="monotone" dataKey="rating" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 3, fill: '#A78BFA' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>

          {/* Topic Stats */}
          <GlassCard className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-white">Top DSA Topic Coverage</h3>
            <p className="mb-3 text-xs text-slate-400">Verified problem counts by LeetCode tag</p>
            {lc.topic_stats.length === 0 ? (
              <EmptyState
                icon={Code2}
                title="Topic breakdown unavailable"
                description="The upstream skill endpoint is currently rate-limited or empty for this account."
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={lc.topic_stats.slice(0, 10)} margin={{ top: 4, right: 8, left: -16, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="tag" angle={-28} textAnchor="end" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B132B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="solved" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>

          {/* Recent Submissions */}
          <GlassCard>
            <h3 className="mb-3 text-sm font-semibold text-white">Recent Submissions</h3>
            {lc.recent_submissions.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="No recent submissions" description="Public submission history is empty or unavailable." />
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {lc.recent_submissions.map((s, i) => (
                  <a
                    key={`${s.titleSlug}-${i}`}
                    href={`https://leetcode.com/problems/${s.titleSlug}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 transition hover:border-violet-500/30"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-white">{s.title}</span>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
                          s.statusDisplay === 'Accepted'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {s.statusDisplay}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {s.lang} · {formatRelativeTime(s.timestamp)}
                    </p>
                  </a>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* Recommended Practice Queue */}
      <GlassCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Recommended Practice Problems</h3>
            <p className="text-xs text-slate-400">
              {lc.weak_topics.length > 0
                ? 'Tailored to your lowest-coverage verified DSA topics'
                : 'Core interview & placement problems (connect a verified LeetCode handle for tag-specific targeting)'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {problems.map((p) => (
            <a
              key={p.slug}
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="group rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition hover:border-violet-500/35 hover:bg-violet-500/[0.04]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    p.difficulty === 'Easy'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : p.difficulty === 'Medium'
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {p.difficulty}
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-violet-300" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-white">{p.title}</h4>
              <p className="mt-1 text-[11px] text-cyan-300/80">{p.topic}</p>
              <p className="mt-1 text-[11px] text-slate-400">{p.reason}</p>
            </a>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
