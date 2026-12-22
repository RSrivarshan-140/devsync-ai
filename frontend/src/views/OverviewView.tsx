import {
  AlertTriangle,
  Award,
  Code2,
  ExternalLink,
  Flame,
  GitBranch,
  GitPullRequest,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardData, NavKey } from '../types';
import { GlassCard, StatCard, StatusPill, EmptyState, fmtNum } from '../components/ui';
import { HeatmapCalendar } from '../components/HeatmapCalendar';

const LANG_COLORS = ['#3B82F6', '#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#EC4899', '#64748B'];

export function OverviewView({
  data,
  onNavigate,
}: {
  data: DashboardData;
  onNavigate: (k: NavKey) => void;
}) {
  const { github: gh, leetcode: lc, combined } = data;
  const ghDelta =
    gh.last_7_days !== null && gh.prev_7_days !== null ? gh.last_7_days - gh.prev_7_days : null;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Honest banner when LeetCode handle could not be verified */}
      {lc.status !== 'connected' && lc.username && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <span className="font-semibold text-amber-100">
                LeetCode @{lc.username} is currently unavailable ({lc.status.replace('_', ' ')}).
              </span>{' '}
              <span className="text-amber-200/85">
                {lc.error || 'No placeholder or fake numbers are shown.'}
              </span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('account')}
            className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 transition hover:bg-amber-500/30"
          >
            Verify Username
          </button>
        </div>
      )}

      {/* Profile Header Strip */}
      <GlassCard className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-violet-500/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {gh.avatar ? (
              <img
                src={gh.avatar}
                alt={gh.username || 'Avatar'}
                className="h-14 w-14 shrink-0 rounded-2xl border border-white/15 object-cover shadow-lg"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-xl font-bold text-white">
                {(gh.username || 'D')[0].toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white">
                  {gh.name || gh.username || 'Developer Profile'}
                </h3>
                {gh.profile_url && (
                  <a
                    href={gh.profile_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    @{gh.username}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {gh.bio || `${fmtNum(gh.public_repos)} public repos · ${fmtNum(gh.followers)} followers · Tracking real verified activity only`}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <StatusPill platform="GitHub" status={gh.status} />
                <StatusPill platform="LeetCode" status={lc.status} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onNavigate('ai')}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate AI Plan
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="GitHub Contributions (365d)"
          value={fmtNum(gh.year_contributions)}
          sublabel={gh.calendar_available ? `${fmtNum(gh.last_30_days)} in last 30d` : 'Calendar unavailable'}
          icon={GitBranch}
          accent="blue"
          unavailable={!gh.calendar_available}
          delta={
            ghDelta !== null
              ? { text: `${ghDelta >= 0 ? '+' : ''}${ghDelta} vs prior wk`, positive: ghDelta >= 0 }
              : undefined
          }
        />
        <StatCard
          label="LeetCode Solved"
          value={lc.available ? fmtNum(lc.total_solved) : 'Unavailable'}
          sublabel={
            lc.available
              ? `E: ${lc.easy_solved} · M: ${lc.medium_solved} · H: ${lc.hard_solved}`
              : lc.status === 'not_found'
              ? 'Username not found'
              : 'Not connected'
          }
          icon={Code2}
          accent="violet"
          unavailable={!lc.available}
        />
        <StatCard
          label="Active Coding Streak"
          value={combined.streaks.current !== null ? `${combined.streaks.current}d` : '—'}
          sublabel={
            combined.streaks.longest !== null
              ? `Best verified: ${combined.streaks.longest}d`
              : 'No calendar data yet'
          }
          icon={Flame}
          accent="amber"
          unavailable={combined.streaks.current === null}
        />
        <StatCard
          label="GitHub Portfolio Stars"
          value={fmtNum(gh.total_stars)}
          sublabel={`${fmtNum(gh.public_repos)} repos · ${fmtNum(gh.pr_count)} PRs`}
          icon={Star}
          accent="emerald"
          unavailable={gh.total_stars === null}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">30-Day Daily Activity</h3>
              <p className="text-xs text-slate-400">Verified GitHub contributions &amp; LeetCode submissions</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300">
              <TrendingUp className="h-3 w-3 text-cyan-400" />
              Consistency: {combined.consistency_score !== null ? `${combined.consistency_score}%` : '—'}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combined.daily_30d} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="ghGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="lcGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B132B',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                {gh.calendar_available && (
                  <Area type="monotone" dataKey="github" name="GitHub" stroke="#3B82F6" strokeWidth={2} fill="url(#ghGrad)" />
                )}
                {lc.calendar_available && (
                  <Area type="monotone" dataKey="leetcode" name="LeetCode" stroke="#8B5CF6" strokeWidth={2} fill="url(#lcGrad)" />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">GitHub Languages</h3>
            <p className="text-xs text-slate-400">Across {gh.tracked_repos} tracked repositories</p>
          </div>
          {gh.languages.length === 0 ? (
            <EmptyState
              icon={GitBranch}
              title="No language data"
              description="Sync a GitHub profile with repositories that detect primary languages."
            />
          ) : (
            <div className="flex flex-col items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gh.languages}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {gh.languages.map((entry, idx) => (
                        <Cell key={entry.name} fill={LANG_COLORS[idx % LANG_COLORS.length]} />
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
              <div className="mt-2 w-full space-y-1.5">
                {gh.languages.slice(0, 5).map((lang, idx) => (
                  <div key={lang.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: LANG_COLORS[idx % LANG_COLORS.length] }}
                      />
                      <span>{lang.name}</span>
                    </div>
                    <span className="font-mono text-slate-400">
                      {lang.count} ({lang.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Weekly Progress + Achievements */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">12-Week Combined Activity</h3>
              <p className="text-xs text-slate-400">Weekly verified momentum</p>
            </div>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              View Calendar →
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={combined.weekly_12w} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="week" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B132B',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                {gh.calendar_available && <Bar dataKey="github" name="GitHub" stackId="a" fill="#3B82F6" radius={[0, 0, 4, 4]} />}
                {lc.calendar_available && <Bar dataKey="leetcode" name="LeetCode" stackId="a" fill="#8B5CF6" radius={[4, 4, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Verified Achievements</h3>
              <p className="text-xs text-slate-400">Earned strictly from real data</p>
            </div>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          {combined.achievements.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No milestones yet"
              description="Keep shipping code and solving problems to unlock verified achievements."
            />
          ) : (
            <div className="space-y-2.5">
              {combined.achievements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{a.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        a.source === 'github'
                          ? 'bg-blue-500/15 text-blue-300'
                          : 'bg-violet-500/15 text-violet-300'
                      }`}
                    >
                      {a.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{a.description}</p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Contribution Heatmap Snapshot */}
      <GlassCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">365-Day Contribution Heatmap</h3>
            <p className="text-xs text-slate-400">
              {gh.contributions_source || 'Connect GitHub to inspect verified daily contributions'}
              {gh.pr_count !== null && (
                <span className="ml-2 inline-flex items-center gap-1 text-slate-400">
                  <GitPullRequest className="h-3 w-3 text-cyan-400" /> {gh.pr_count} authored PRs
                </span>
              )}
            </p>
          </div>
          <button
            onClick={() => onNavigate('github')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300"
          >
            Explore GitHub Analytics →
          </button>
        </div>
        <HeatmapCalendar data={combined.heatmap} mode="combined" />
      </GlassCard>
    </div>
  );
}
