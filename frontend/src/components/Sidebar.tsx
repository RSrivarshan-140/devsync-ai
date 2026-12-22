import {
  Activity,
  Bot,
  CalendarDays,
  Code2,
  GitBranch,
  LayoutDashboard,
  Settings,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import type { NavKey } from '../types';

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'github', label: 'GitHub Analytics', icon: GitBranch },
  { key: 'leetcode', label: 'LeetCode Analytics', icon: Code2 },
  { key: 'calendar', label: 'Activity Calendar', icon: CalendarDays },
  { key: 'ai', label: 'AI Insights', icon: Sparkles },
  { key: 'automation', label: 'Automation Settings', icon: Settings },
  { key: 'account', label: 'Account Settings', icon: UserCog },
];

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  aiProvider,
  dbLabel,
}: {
  active: NavKey;
  onSelect: (key: NavKey) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  aiProvider: string;
  dbLabel: string;
}) {
  const navContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 shadow-glow">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              DevSync <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">AI</span>
            </h1>
            <p className="text-[11px] text-slate-400">Developer Activity Hub</p>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => {
                onSelect(item.key);
                onCloseMobile();
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'border border-blue-500/30 bg-gradient-to-r from-blue-500/20 via-indigo-500/15 to-violet-500/10 text-white shadow-[0_0_20px_rgba(59,130,246,0.12)]'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4.5 w-4.5 transition-colors ${
                  isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              />
              <span>{item.label}</span>
              {isActive && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.9)]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Engine Status */}
      <div className="p-4">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Bot className="h-4 w-4 text-violet-400" />
            <span>Engine Status</span>
          </div>
          <div className="mt-2 space-y-1 text-[11px] text-slate-400">
            <div className="flex justify-between">
              <span>AI Mode</span>
              <span className="font-mono text-violet-300">
                {aiProvider === 'data_engine' ? 'Data Engine' : aiProvider.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Database</span>
              <span className="font-mono text-cyan-300">
                {dbLabel.includes('PostgreSQL') ? 'PostgreSQL' : 'SQLite'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="glass-panel fixed inset-y-0 left-0 z-30 hidden w-64 border-r lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="glass-panel relative h-full w-72 border-r shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
