import { useEffect, useState } from 'react';
import {
  Clock,
  Edit3,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitFork,
  GitPullRequest,
  Lock,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { api } from '../api';
import type {
  DashboardData,
  GitHubEventItem,
  GitHubPRItem,
  GitHubRepoItem,
  GitOpItem,
} from '../types';
import {
  EmptyState,
  GlassCard,
  Modal,
  StatCard,
  StatusPill,
  fmtNum,
  formatRelativeTime,
} from '../components/ui';

export function GitHubView({
  data,
  onRefresh,
  onToast,
}: {
  data: DashboardData;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const gh = data.github;
  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [events, setEvents] = useState<GitHubEventItem[]>([]);
  const [prs, setPrs] = useState<GitHubPRItem[]>([]);
  const [ops, setOps] = useState<GitOpItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals (OAuth + Explicit user approval)
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrivate, setNewPrivate] = useState(false);
  const [newApproved, setNewApproved] = useState(false);
  const [busy, setBusy] = useState(false);

  const [editRepo, setEditRepo] = useState<GitHubRepoItem | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editTopics, setEditTopics] = useState('');
  const [editHomepage, setEditHomepage] = useState('');
  const [editApproved, setEditApproved] = useState(false);

  const [commitRepo, setCommitRepo] = useState<GitHubRepoItem | null>(null);
  const [filePath, setFilePath] = useState('README.md');
  const [fileContent, setFileContent] = useState('');
  const [commitMsg, setCommitMsg] = useState('docs: update via DevSync AI');
  const [commitBranch, setCommitBranch] = useState('main');
  const [commitApproved, setCommitApproved] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, eRes, pRes, oRes] = await Promise.all([
        api.getRepos(),
        api.getEvents(),
        api.getPRs(),
        api.getGitOps(),
      ]);
      setRepos(rRes.repos);
      setEvents(eRes.events);
      setPrs(pRes.prs);
      setOps(oRes.operations);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Failed to load GitHub details', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [data.github.last_synced_at]);

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApproved) return;
    setBusy(true);
    try {
      const res = await api.createRepo({
        name: newName.trim(),
        description: newDesc.trim(),
        private: newPrivate,
        auto_init: true,
        confirmed: true,
      });
      onToast(res.message, 'success');
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      setNewApproved(false);
      await loadAll();
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Create repo failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRepo || !editApproved) return;
    setBusy(true);
    try {
      const res = await api.updateRepo(editRepo.name, {
        description: editDesc,
        homepage: editHomepage,
        topics: editTopics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        confirmed: true,
      });
      onToast(res.message, 'success');
      setEditRepo(null);
      setEditApproved(false);
      await loadAll();
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update repo failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCommitFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitRepo || !commitApproved) return;
    setBusy(true);
    try {
      const res = await api.commitFile(commitRepo.name, {
        path: filePath.trim(),
        content: fileContent,
        commit_message: commitMsg.trim(),
        branch: commitBranch.trim() || 'main',
        confirmed: true,
      });
      onToast(res.message, 'success');
      setCommitRepo(null);
      setCommitApproved(false);
      setFileContent('');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Commit failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusPill platform="GitHub" status={gh.status} />
          {gh.rate_limit_remaining !== null && gh.rate_limit_total !== null && (
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-slate-400">
              API quota: <span className="font-mono text-cyan-300">{gh.rate_limit_remaining}</span>/{gh.rate_limit_total}
            </span>
          )}
        </div>

        <button
          onClick={() => setCreateOpen(true)}
          disabled={!gh.oauth_connected}
          title={gh.oauth_connected ? 'Create a new repository' : 'Connect GitHub OAuth in Account Settings to enable write operations'}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/15 px-3.5 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" />
          New Repository
          {!gh.oauth_connected && <Lock className="h-3 w-3 opacity-70" />}
        </button>
      </div>

      {!gh.oauth_connected && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-blue-500/25 bg-blue-500/10 px-4 py-3 text-xs text-blue-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
          <div>
            Reading live public data for <span className="font-mono font-semibold text-white">@{gh.username}</span>. To create/update repositories or run approved Git commits from DevSync AI, connect GitHub OAuth under{' '}
            <span className="font-semibold text-white">Account Settings</span>.
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Public Repositories" value={fmtNum(gh.public_repos)} sublabel={`${gh.tracked_repos} tracked locally`} icon={GitBranch} accent="blue" />
        <StatCard label="Total Stars" value={fmtNum(gh.total_stars)} sublabel={`${fmtNum(gh.total_forks)} total forks`} icon={Star} accent="amber" />
        <StatCard label="Pull Requests" value={fmtNum(gh.pr_count)} sublabel={`${fmtNum(gh.open_prs)} currently open`} icon={GitPullRequest} accent="violet" />
        <StatCard label="Contributions (30d)" value={fmtNum(gh.last_30_days)} sublabel={`${fmtNum(gh.last_7_days)} in last 7 days`} icon={Clock} accent="cyan" unavailable={!gh.calendar_available} />
      </div>

      {/* Repositories Grid */}
      <GlassCard>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Repositories ({repos.length})</h3>
            <p className="text-xs text-slate-400">Sorted by most recently pushed commit</p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-white/[0.04]" />
            ))}
          </div>
        ) : repos.length === 0 ? (
          <EmptyState
            icon={GitBranch}
            title="No repositories synced"
            description="Sync your GitHub profile to inspect repositories, stars, languages, and stale project alerts."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {repos.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] p-4 transition hover:border-blue-500/30"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={r.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-300 hover:text-blue-200"
                    >
                      {r.name}
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                    <div className="flex items-center gap-1.5">
                      {r.is_private && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">Private</span>
                      )}
                      {r.language && (
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300">
                          {r.language}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">
                    {r.description || 'No description added yet.'}
                  </p>
                  {r.topics.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.topics.slice(0, 5).map((t) => (
                        <span key={t} className="rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] text-blue-300">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3 text-amber-400" /> {r.stargazers_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3 w-3 text-slate-400" /> {r.forks_count}
                    </span>
                    <span>Pushed {formatRelativeTime(r.pushed_at)}</span>
                  </div>
                  {gh.oauth_connected && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditRepo(r);
                          setEditDesc(r.description || '');
                          setEditHomepage(r.homepage || '');
                          setEditTopics(r.topics.join(', '));
                          setEditApproved(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                      >
                        <Edit3 className="h-2.5 w-2.5" /> Edit
                      </button>
                      <button
                        onClick={() => {
                          setCommitRepo(r);
                          setCommitBranch(r.default_branch || 'main');
                          setCommitApproved(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300 hover:bg-violet-500/20"
                      >
                        <FileCode2 className="h-2.5 w-2.5" /> Commit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Recent Activity & PRs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard>
          <h3 className="mb-3 text-sm font-semibold text-white">Recent GitHub Events</h3>
          {events.length === 0 ? (
            <EmptyState icon={Clock} title="No recent public events" description="GitHub retains public events for ~90 days." />
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {events.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-medium text-cyan-300">{ev.repo_name}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">{formatRelativeTime(ev.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <h3 className="mb-3 text-sm font-semibold text-white">Authored Pull Requests &amp; Git Ops</h3>
          {prs.length === 0 && ops.length === 0 ? (
            <EmptyState
              icon={GitPullRequest}
              title="No pull requests found"
              description="Open or merged PRs authored by your GitHub account will appear here after sync."
            />
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {prs.map((pr) => (
                <a
                  key={pr.id}
                  href={pr.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 transition hover:border-blue-500/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      #{pr.pr_number} {pr.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        pr.state === 'open' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-violet-500/15 text-violet-300'
                      }`}
                    >
                      {pr.state}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {pr.repo_full_name} · {formatRelativeTime(pr.created_at)}
                  </p>
                </a>
              ))}
              {ops.map((op) => (
                <div key={op.id} className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-blue-300">{op.action}</span>
                    <span className="text-[10px] text-slate-500">{formatRelativeTime(op.created_at)}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">
                    {op.repo_name} — <span className="capitalize">{op.status}</span> (approved by user)
                  </p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Create Repo Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create GitHub Repository">
        <form onSubmit={handleCreateRepo} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Repository Name</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="my-awesome-project"
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Description</label>
            <input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short summary of what this repository builds"
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <label className="flex items-center gap-2 text-slate-300">
            <input type="checkbox" checked={newPrivate} onChange={(e) => setNewPrivate(e.target.checked)} />
            Make repository private
          </label>
          <label className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={newApproved}
              onChange={(e) => setNewApproved(e.target.checked)}
            />
            <span>I explicitly approve creating this repository on my GitHub account.</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-white/10 px-4 py-2 text-slate-300 hover:bg-white/5">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newApproved || busy}
              className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Approve & Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Repo Modal */}
      <Modal open={!!editRepo} onClose={() => setEditRepo(null)} title={`Update ${editRepo?.name || ''}`}>
        <form onSubmit={handleUpdateRepo} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">Description</label>
            <input
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Homepage URL</label>
            <input
              value={editHomepage}
              onChange={(e) => setEditHomepage(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Topics (comma separated)</label>
            <input
              value={editTopics}
              onChange={(e) => setEditTopics(e.target.value)}
              placeholder="react, typescript, fastapi"
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
            <input type="checkbox" className="mt-0.5" checked={editApproved} onChange={(e) => setEditApproved(e.target.checked)} />
            <span>I explicitly approve updating metadata on GitHub repository `{editRepo?.full_name}`.</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditRepo(null)} className="rounded-xl border border-white/10 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" disabled={!editApproved || busy} className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {busy ? 'Saving…' : 'Approve & Update'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Commit File Modal */}
      <Modal open={!!commitRepo} onClose={() => setCommitRepo(null)} title={`Commit File to ${commitRepo?.name || ''}`}>
        <form onSubmit={handleCommitFile} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-300">File Path</label>
              <input
                required
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Branch</label>
              <input
                required
                value={commitBranch}
                onChange={(e) => setCommitBranch(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Commit Message</label>
            <input
              required
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 text-xs text-white outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-300">Content</label>
            <textarea
              required
              rows={5}
              value={fileContent}
              onChange={(e) => setFileContent(e.target.value)}
              placeholder="# Updated documentation..."
              className="w-full rounded-xl border border-white/10 bg-navy-900/70 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500"
            />
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
            <input type="checkbox" className="mt-0.5" checked={commitApproved} onChange={(e) => setCommitApproved(e.target.checked)} />
            <span>I explicitly approve pushing this genuine file commit to `{commitRepo?.full_name}`.</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCommitRepo(null)} className="rounded-xl border border-white/10 px-4 py-2 text-slate-300">
              Cancel
            </button>
            <button type="submit" disabled={!commitApproved || busy} className="rounded-xl bg-violet-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {busy ? 'Committing…' : 'Approve & Commit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
