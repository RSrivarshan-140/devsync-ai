import { Code2, GitBranch, LayoutDashboard, Menu, Sparkles } from 'lucide-react';
import type { NavKey } from '../types';

const TABS: Array<{
  key: NavKey | 'more';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Home', icon: LayoutDashboard },
  { key: 'github', label: 'GitHub', icon: GitBranch },
  { key: 'leetcode', label: 'LeetCode', icon: Code2 },
  { key: 'ai', label: 'AI', icon: Sparkles },
  { key: 'more', label: 'More', icon: Menu },
];

export function MobileNav({
  active,
  onSelect,
  onOpenMore,
}: {
  active: NavKey;
  onSelect: (key: NavKey) => void;
  onOpenMore: () => void;
}) {
  const isMoreActive = active === 'calendar' || active === 'automation' || active === 'account';

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.09] bg-[#070D1F]/90 backdrop-blur-2xl lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1.5 py-1.5">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.key === 'more' ? isMoreActive : active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                if (tab.key === 'more') {
                  onOpenMore();
                } else {
                  onSelect(tab.key);
                }
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 transition-colors active:scale-95 ${
                isActive ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span className="absolute top-0.5 h-0.5 w-6 rounded-full bg-gradient-to-r from-blue-400 to-violet-400 shadow-[0_0_10px_rgba(96,165,250,0.8)]" />
              )}
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
