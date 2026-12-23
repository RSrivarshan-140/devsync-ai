import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../types';

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Unknown';
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function fmtNum(val: number | null | undefined, suffix = ''): string {
  if (val === null || val === undefined) return '—';
  return `${val.toLocaleString()}${suffix}`;
}

export function GlassCard({
  children,
  className = '',
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={`glass-card rounded-2xl p-5 ${hover ? 'glass-card-hover' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'blue',
  delta,
  unavailable = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'blue' | 'violet' | 'cyan' | 'emerald' | 'amber';
  delta?: { text: string; positive?: boolean };
  unavailable?: boolean;
}) {
  const accentMap = {
    blue: 'from-blue-500/20 to-blue-600/5 text-blue-400 border-blue-500/25',
    violet: 'from-violet-500/20 to-violet-600/5 text-violet-400 border-violet-500/25',
    cyan: 'from-cyan-500/20 to-cyan-600/5 text-cyan-400 border-cyan-500/25',
    emerald: 'from-emerald-500/20 to-emerald-600/5 text-emerald-400 border-emerald-500/25',
    amber: 'from-amber-500/20 to-amber-600/5 text-amber-400 border-amber-500/25',
  };

  return (
    <GlassCard hover className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight ${
              unavailable ? 'text-slate-500' : 'text-white'
            }`}
          >
            {value}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br ${accentMap[accent]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={unavailable ? 'text-amber-400/90' : 'text-slate-400'}>
          {sublabel || (unavailable ? 'Data unavailable' : 'Verified live')}
        </span>
        {delta && (
          <span
            className={`rounded-full px-2 py-0.5 font-medium ${
              delta.positive
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {delta.text}
          </span>
        )}
      </div>
    </GlassCard>
  );
}

export function StatusPill({
  platform,
  status,
  compact = false,
}: {
  platform: 'GitHub' | 'LeetCode';
  status: ConnectionStatus;
  compact?: boolean;
}) {
  const cfg: Record<
    ConnectionStatus,
    { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    oauth_connected: {
      label: 'OAuth Connected',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      icon: CheckCircle2,
    },
    connected: {
      label: 'Connected',
      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      icon: CheckCircle2,
    },
    not_found: {
      label: 'Not Found',
      cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      icon: AlertCircle,
    },
    rate_limited: {
      label: 'Rate Limited',
      cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
      icon: Clock,
    },
    unavailable: {
      label: 'Unavailable',
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      icon: WifiOff,
    },
    error: {
      label: 'Error',
      cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      icon: ShieldAlert,
    },
    unconfigured: {
      label: 'Not Connected',
      cls: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
      icon: AlertCircle,
    },
  };
  const info = cfg[status] || cfg.unconfigured;
  const Icon = info.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${info.cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>
        {compact ? platform : `${platform}: ${info.label}`}
      </span>
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-navy-900/40 px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-card relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const tok = match[0];
    if (tok.startsWith('[')) {
      const m = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (m) {
        parts.push(
          <a
            key={idx++}
            href={m[2]}
            target="_blank"
            rel="noreferrer"
            className="text-blue-400 underline decoration-blue-400/40 underline-offset-2 hover:text-blue-300"
          >
            {m[1]}
          </a>
        );
      }
    } else if (tok.startsWith('**')) {
      parts.push(
        <strong key={idx++} className="font-semibold text-white">
          {renderInline(tok.slice(2, -2))}
        </strong>
      );
    } else if (tok.startsWith('`')) {
      parts.push(
        <code
          key={idx++}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('*')) {
      parts.push(
        <em key={idx++} className="italic text-slate-300">
          {tok.slice(1, -1)}
        </em>
      );
    }
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function MarkdownLite({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-300">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="pt-2 text-sm font-semibold text-blue-300">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="pt-2 text-base font-bold text-white">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="border-l-2 border-violet-500/60 bg-violet-500/5 py-1.5 pl-3 text-xs text-slate-300"
            >
              {renderInline(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
          const text = line.replace(/^(-|\d+\.)\s+/, '');
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
              <span>{renderInline(text)}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
