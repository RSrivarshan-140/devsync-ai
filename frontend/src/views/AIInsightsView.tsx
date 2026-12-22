import { useEffect, useState } from 'react';
import {
  Bot,
  CalendarCheck2,
  ExternalLink,
  FolderGit2,
  Send,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api';
import type { AIInsightItem } from '../types';
import { EmptyState, GlassCard, MarkdownLite, formatRelativeTime } from '../components/ui';

const QUICK_ACTIONS = [
  { kind: 'analysis', label: 'Unified Analysis', desc: 'GitHub + LeetCode summary', icon: Sparkles },
  { kind: 'weekly_plan', label: 'Weekly Plan', desc: '7-day custom roadmap', icon: CalendarCheck2 },
  { kind: 'weak_topics', label: 'Weak DSA Topics', desc: 'Targeted problem queue', icon: Target },
  { kind: 'repo_advice', label: 'Repo Portfolio Audit', desc: 'Improve GitHub signal', icon: FolderGit2 },
  { kind: 'trend_explanation', label: 'Explain Trends', desc: '7d vs prior week deltas', icon: TrendingUp },
];

export function AIInsightsView({
  onToast,
}: {
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [insights, setInsights] = useState<AIInsightItem[]>([]);
  const [provider, setProvider] = useState('data_engine');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const res = await api.getInsights();
      setProvider(res.provider);
      setInsights(res.insights);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Failed to load AI insights', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const handleGenerate = async (kind: string, customPrompt?: string) => {
    setGenerating(kind);
    try {
      const res = await api.generateInsight(kind, customPrompt);
      setInsights((prev) => [res.insight, ...prev]);
      if (customPrompt) setPrompt('');
      onToast('Insight generated from your verified profile data.', 'success');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Generation failed', 'error');
    } finally {
      setGenerating(null);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteInsight(id);
      setInsights((prev) => prev.filter((i) => i.id !== id));
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Engine Badge & Info */}
      <GlassCard className="relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-blue-500/20 text-violet-300 border border-violet-500/30">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-white">DevSync AI Intelligence</h3>
                <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
                  {provider === 'data_engine' ? 'Local Data Analytics Engine' : `Live LLM · ${provider}`}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {provider === 'data_engine'
                  ? 'Analyzing strictly your real GitHub & LeetCode database records. Add GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY to backend/.env to enable conversational LLM coaching.'
                  : 'Powered by your configured LLM API with real verified profile context.'}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            const active = generating === a.kind;
            return (
              <button
                key={a.kind}
                onClick={() => handleGenerate(a.kind)}
                disabled={!!generating}
                className="flex flex-col items-start rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-left transition hover:border-violet-500/40 hover:bg-violet-500/10 disabled:opacity-50"
              >
                <Icon className={`h-4 w-4 text-violet-400 ${active ? 'animate-pulse' : ''}`} />
                <span className="mt-2 text-xs font-semibold text-white">
                  {active ? 'Analyzing…' : a.label}
                </span>
                <span className="text-[11px] text-slate-400">{a.desc}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Question */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (prompt.trim()) handleGenerate('chat', prompt.trim());
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about your repos, coding streak, DSA strategy, or interview prep..."
            className="flex-1 rounded-xl border border-white/10 bg-navy-900/75 px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || !!generating}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:from-violet-500 hover:to-blue-500 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Ask AI
          </button>
        </form>
      </GlassCard>

      {/* Insights History */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      ) : insights.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={Sparkles}
            title="No AI insights generated yet"
            description="Click any quick analysis button above or ask a question to generate personalized feedback grounded in your live GitHub & LeetCode data."
          />
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {insights.map((ins) => (
            <GlassCard key={ins.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <div>
                  <h4 className="text-sm font-semibold text-white">{ins.title}</h4>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatRelativeTime(ins.created_at)} · Generated by{' '}
                    <span className="font-mono text-violet-300">{ins.provider}</span>
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(ins.id)}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                  title="Delete insight"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <MarkdownLite content={ins.content} />

              {ins.structured?.recommendations && ins.structured.recommendations.length > 0 && (
                <div className="mt-4 border-t border-white/[0.06] pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Suggested Practice Links
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ins.structured.recommendations.map((rec) => (
                      <a
                        key={rec.slug}
                        href={rec.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-200 transition hover:border-blue-500/40 hover:text-blue-200"
                      >
                        <span>{rec.title}</span>
                        <span className="text-[10px] text-slate-400">({rec.difficulty})</span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
