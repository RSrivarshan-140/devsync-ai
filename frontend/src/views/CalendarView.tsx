import { useState } from 'react';
import { CalendarDays, Flame, GitBranch, Code2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardData, HeatmapPoint } from '../types';
import { GlassCard, StatCard, fmtNum } from '../components/ui';
import { HeatmapCalendar } from '../components/HeatmapCalendar';

export function CalendarView({ data }: { data: DashboardData }) {
  const { github: gh, leetcode: lc, combined } = data;
  const [mode, setMode] = useState<'combined' | 'github' | 'leetcode'>('combined');
  const [selectedDay, setSelectedDay] = useState<HeatmapPoint | null>(null);

  const activeStreak =
    mode === 'github'
      ? gh.streaks
      : mode === 'leetcode'
      ? lc.streaks
      : combined.streaks;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs">
          {(['combined', 'github', 'leetcode'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-lg px-3.5 py-1.5 font-medium capitalize transition ${
                mode === m
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-400">
          {mode === 'github'
            ? gh.contributions_source || 'GitHub calendar unavailable'
            : mode === 'leetcode'
            ? lc.calendar_available
              ? 'LeetCode public submission calendar'
              : 'LeetCode calendar unavailable'
            : 'Combined verified GitHub + LeetCode daily activity'}
        </span>
      </div>

      {/* Streak Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current Streak"
          value={activeStreak.current !== null ? `${activeStreak.current}d` : '—'}
          sublabel="Consecutive active days ending today/yesterday"
          icon={Flame}
          accent="amber"
          unavailable={activeStreak.current === null}
        />
        <StatCard
          label="Longest Streak (365d)"
          value={activeStreak.longest !== null ? `${activeStreak.longest}d` : '—'}
          sublabel="Best verified streak"
          icon={CalendarDays}
          accent="blue"
          unavailable={activeStreak.longest === null}
        />
        <StatCard
          label="Active Days"
          value={activeStreak.active_days !== null ? fmtNum(activeStreak.active_days) : '—'}
          sublabel={activeStreak.last_active_date ? `Last active: ${activeStreak.last_active_date}` : 'No activity recorded'}
          icon={GitBranch}
          accent="emerald"
          unavailable={activeStreak.active_days === null}
        />
        <StatCard
          label="Last 7 Days"
          value={
            mode === 'github'
              ? fmtNum(gh.last_7_days)
              : mode === 'leetcode'
              ? fmtNum(lc.last_7_days)
              : fmtNum(combined.total_7d)
          }
          sublabel="Verified recent momentum"
          icon={Code2}
          accent="violet"
          unavailable={
            (mode === 'github' && gh.last_7_days === null) ||
            (mode === 'leetcode' && lc.last_7_days === null) ||
            (mode === 'combined' && combined.total_7d === null)
          }
        />
      </div>

      {/* Full Heatmap */}
      <GlassCard>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Interactive 52-Week Activity Heatmap</h3>
            <p className="text-xs text-slate-400">Zero denotes verified 0 activity; unavailable sources show explicitly below</p>
          </div>
        </div>
        <HeatmapCalendar data={combined.heatmap} mode={mode} onSelectDay={setSelectedDay} />
      </GlassCard>

      {/* Day Inspector + Weekly Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard>
          <h3 className="text-sm font-semibold text-white">Selected Day Inspector</h3>
          {selectedDay ? (
            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="font-mono text-sm font-semibold text-white">{selectedDay.date}</p>
                <p className="mt-0.5 text-slate-400">
                  {new Date(`${selectedDay.date}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-blue-500/20 bg-blue-500/5 px-3.5 py-2.5">
                <span className="text-blue-200">GitHub Contributions</span>
                <span className="font-mono font-semibold text-white">
                  {selectedDay.github === null ? 'Unavailable' : selectedDay.github}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-violet-500/20 bg-violet-500/5 px-3.5 py-2.5">
                <span className="text-violet-200">LeetCode Submissions</span>
                <span className="font-mono font-semibold text-white">
                  {selectedDay.leetcode === null ? 'Unavailable' : selectedDay.leetcode}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-6 text-xs text-slate-400">
              Click any square in the heatmap above to inspect verified GitHub and LeetCode activity for that date.
            </p>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-white">Weekly Breakdown (Last 12 Weeks)</h3>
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
                {(mode === 'combined' || mode === 'github') && gh.calendar_available && (
                  <Bar dataKey="github" name="GitHub" stackId="s" fill="#3B82F6" radius={[0, 0, 4, 4]} />
                )}
                {(mode === 'combined' || mode === 'leetcode') && lc.calendar_available && (
                  <Bar dataKey="leetcode" name="LeetCode" stackId="s" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
