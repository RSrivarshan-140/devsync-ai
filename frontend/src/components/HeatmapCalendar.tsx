import { useMemo, useState } from 'react';
import type { HeatmapPoint } from '../types';

type Mode = 'combined' | 'github' | 'leetcode';

const LEVEL_COLORS = [
  'bg-slate-800/70 border-white/[0.04]',
  'bg-blue-900/80 border-blue-500/20',
  'bg-blue-700/85 border-blue-400/30',
  'bg-violet-500/85 border-violet-300/40',
  'bg-cyan-400/90 border-cyan-200/50',
];

export function HeatmapCalendar({
  data,
  mode = 'combined',
  onSelectDay,
}: {
  data: HeatmapPoint[];
  mode?: Mode;
  onSelectDay?: (day: HeatmapPoint) => void;
}) {
  const [hovered, setHovered] = useState<HeatmapPoint | null>(null);

  const weeks = useMemo(() => {
    if (!data.length) return [];
    const firstDate = new Date(`${data[0].date}T00:00:00`);
    const padCount = firstDate.getDay(); // 0 = Sun
    const padded: Array<HeatmapPoint | null> = Array(padCount).fill(null).concat(data);
    const cols: Array<Array<HeatmapPoint | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [data]);

  const monthLabels = useMemo(() => {
    const labels: Array<{ idx: number; label: string }> = [];
    let lastMonth = -1;
    weeks.forEach((col, idx) => {
      const firstReal = col.find(Boolean);
      if (!firstReal) return;
      const m = new Date(`${firstReal.date}T00:00:00`).getMonth();
      if (m !== lastMonth) {
        lastMonth = m;
        labels.push({
          idx,
          label: new Date(`${firstReal.date}T00:00:00`).toLocaleString(undefined, { month: 'short' }),
        });
      }
    });
    return labels;
  }, [weeks]);

  function getValueAndLevel(cell: HeatmapPoint): { count: number | null; level: number } {
    const count =
      mode === 'github' ? cell.github : mode === 'leetcode' ? cell.leetcode : cell.total;
    if (count === null || count === 0) return { count, level: 0 };
    if (mode === 'github') return { count, level: Math.min(4, Math.max(1, cell.githubLevel || 1)) };
    if (count >= 8) return { count, level: 4 };
    if (count >= 5) return { count, level: 3 };
    if (count >= 2) return { count, level: 2 };
    return { count, level: 1 };
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-full">
          {/* Month headers */}
          <div className="mb-1.5 flex pl-8 text-[10px] text-slate-500">
            {weeks.map((_, idx) => {
              const found = monthLabels.find((m) => m.idx === idx);
              return (
                <div key={idx} className="w-[14px] shrink-0 overflow-visible whitespace-nowrap">
                  {found ? found.label : ''}
                </div>
              );
            })}
          </div>
          <div className="flex gap-1">
            <div className="flex w-7 shrink-0 flex-col justify-between py-0.5 text-[10px] text-slate-500">
              <span>Sun</span>
              <span>Tue</span>
              <span>Thu</span>
              <span>Sat</span>
            </div>
            <div className="flex gap-[3px]">
              {weeks.map((col, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]">
                  {col.map((cell, dIdx) => {
                    if (!cell) {
                      return <div key={dIdx} className="h-[11px] w-[11px]" />;
                    }
                    const { level } = getValueAndLevel(cell);
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => onSelectDay?.(cell)}
                        className={`h-[11px] w-[11px] rounded-[2.5px] border transition-transform hover:scale-125 ${LEVEL_COLORS[level]}`}
                        aria-label={`${cell.date}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 sm:hidden">← Swipe horizontally to browse all 52 weeks →</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-h-[20px] text-slate-400">
          {hovered ? (
            <span>
              <span className="font-mono font-medium text-white">{hovered.date}</span>
              {' · '}
              GitHub:{' '}
              <span className="text-blue-300">
                {hovered.github === null ? 'unavailable' : hovered.github}
              </span>
              {' · '}
              LeetCode:{' '}
              <span className="text-violet-300">
                {hovered.leetcode === null ? 'unavailable' : hovered.leetcode}
              </span>
            </span>
          ) : (
            <span>Hover or click a day to inspect verified activity</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span>Less</span>
          {LEVEL_COLORS.map((cls, i) => (
            <span key={i} className={`h-2.5 w-2.5 rounded-[2px] border ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
