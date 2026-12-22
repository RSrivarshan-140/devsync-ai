import { useEffect, useState } from 'react';
import {
  Database,
  ExternalLink,
  KeyRound,
  Link2,
  Lock,
  Save,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import { api } from '../api';
import type { AccountUser, SystemInfo } from '../types';
import { GlassCard, StatusPill, formatRelativeTime } from '../components/ui';

export function AccountView({
  onRefresh,
  onToast,
}: {
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [ghInput, setGhInput] = useState('');
  const [lcInput, setLcInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await api.getAccount();
      setUser(res.user);
      setSystem(res.system);
      setGhInput(res.user.github_username || '');
      setLcInput(res.user.leetcode_username || '');
      setNameInput(res.user.display_name || '');
      setEmailInput(res.user.email || '');
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Failed to load account', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProfiles = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.connectProfiles({
        github_username: ghInput.trim(),
        leetcode_username: lcInput.trim(),
        display_name: nameInput.trim(),
        email: emailInput.trim(),
      });
      setUser(res.user);
      const msgs = Object.values(res.sync).map((s) => s.message);
      onToast(msgs.length ? msgs.join(' | ') : 'Account profiles updated.', res.sync.leetcode && !res.sync.leetcode.ok ? 'error' : 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnectOAuth = async () => {
    try {
      const res = await api.disconnectOAuth();
      onToast(res.message, 'success');
      await load();
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Disconnect failed', 'error');
    }
  };

  if (!user || !system) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white/[0.04]" />;
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Profile Connection Form */}
        <GlassCard>
          <div className="mb-4 flex items-center gap-2.5">
            <Link2 className="h-4.5 w-4.5 text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-white">Connected Profiles</h3>
              <p className="text-xs text-slate-400">Update your GitHub &amp; LeetCode handles to sync real data</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfiles} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-slate-300">Display Name</span>
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Email (optional)</span>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="student@college.edu"
                  className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">GitHub Username</span>
                <StatusPill platform="GitHub" status={user.github_status} compact />
              </div>
              <input
                value={ghInput}
                onChange={(e) => setGhInput(e.target.value)}
                placeholder="RSrivarshan-140"
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 font-mono text-sm text-white outline-none focus:border-blue-500"
              />
              <span className="text-[11px] text-slate-500">
                Last synced: {formatRelativeTime(user.github_last_synced_at)}
              </span>
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">LeetCode Username</span>
                <StatusPill platform="LeetCode" status={user.leetcode_status} compact />
              </div>
              <input
                value={lcInput}
                onChange={(e) => setLcInput(e.target.value)}
                placeholder="your-leetcode-slug"
                className="w-full rounded-xl border border-white/10 bg-navy-900/75 px-3 py-2 font-mono text-sm text-white outline-none focus:border-violet-500"
              />
              {user.leetcode_error && (
                <p className="text-[11px] text-amber-300">{user.leetcode_error}</p>
              )}
              <span className="text-[11px] text-slate-500">
                Copy the exact slug from leetcode.com/u/&lt;username&gt;/
              </span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-violet-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving & Verifying…' : 'Save & Sync Profiles'}
            </button>
          </form>
        </GlassCard>

        {/* GitHub OAuth Security Card */}
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4.5 w-4.5 text-violet-400" />
              <div>
                <h3 className="text-sm font-semibold text-white">GitHub OAuth Authentication</h3>
                <p className="text-xs text-slate-400">Encrypted server-side tokens (never exposed to browser)</p>
              </div>
            </div>
          </div>

          {user.github_oauth_connected ? (
            <div className="space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs">
              <p className="font-semibold text-emerald-200">
                Connected via OAuth as @{user.github_username}
              </p>
              <p className="text-emerald-200/80">
                Scopes: <span className="font-mono">{user.github_oauth_scopes || 'read:user repo'}</span>. Token is Fernet-encrypted at rest in the database.
              </p>
              <button
                onClick={handleDisconnectOAuth}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Unlink className="h-3.5 w-3.5" />
                Disconnect OAuth
              </button>
            </div>
          ) : system.github_oauth_configured ? (
            <div className="space-y-3 rounded-xl border border-blue-500/25 bg-blue-500/10 p-4 text-xs">
              <p className="text-blue-100">
                GitHub OAuth is configured on this server. Sign in to unlock private repos, GraphQL contribution calendar, 5,000 req/hr quota, and approved repo write operations.
              </p>
              <a
                href={api.oauthLoginUrl}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-semibold text-slate-900 transition hover:bg-slate-200"
              >
                Connect with GitHub OAuth
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <Lock className="h-4 w-4" />
                OAuth App Credentials Not Configured Yet
              </div>
              <p className="leading-relaxed text-slate-400">
                Public GitHub data works immediately without OAuth. To enable full OAuth sign-in, private repos, and repo create/update operations:
              </p>
              <ol className="list-decimal space-y-1 pl-4 text-slate-300">
                <li>Create an OAuth App at <span className="font-mono text-blue-300">github.com/settings/developers</span></li>
                <li>
                  Set Authorization callback URL to:{' '}
                  <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                    {system.github_redirect_uri}
                  </code>
                </li>
                <li>
                  Add <code className="font-mono text-cyan-300">GITHUB_CLIENT_ID</code> and{' '}
                  <code className="font-mono text-cyan-300">GITHUB_CLIENT_SECRET</code> to{' '}
                  <code className="font-mono text-cyan-300">backend/.env</code> and restart.
                </li>
              </ol>
            </div>
          )}

          {/* System & Security Status */}
          <div className="space-y-2 border-t border-white/[0.08] pt-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Security &amp; Infrastructure
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <span className="inline-flex shrink-0 items-center gap-1.5 text-slate-400">
                  <Database className="h-3.5 w-3.5" /> Database
                </span>
                <span className="truncate text-right font-mono text-[11px] text-cyan-300">{system.database}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <span className="shrink-0 text-slate-400">AI Provider</span>
                <span className="truncate text-right font-mono text-[11px] text-violet-300">{system.ai_provider}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <span className="shrink-0 text-slate-400">Token Storage</span>
                <span className="truncate text-right font-mono text-[11px] text-emerald-300">Fernet Encrypted</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <span className="shrink-0 text-slate-400">Sessions</span>
                <span className="truncate text-right font-mono text-[11px] text-emerald-300">HttpOnly · SameSite</span>
              </div>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
