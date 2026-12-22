import type {
  AIInsightItem,
  AccountUser,
  AutomationConfig,
  DashboardData,
  GitHubEventItem,
  GitHubPRItem,
  GitHubRepoItem,
  GitOpItem,
  NotificationItem,
  ProblemRecommendation,
  SyncLogItem,
  SystemInfo,
  TopicStat,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL ? String(import.meta.env.VITE_API_URL).replace(/\/$/, '') : '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || err.message || msg;
    } catch {
      // keep default
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  oauthLoginUrl: `${API_BASE}/api/auth/github/login`,

  getDashboard: () => request<DashboardData>('/api/dashboard'),

  sync: (source: 'all' | 'github' | 'leetcode' = 'all', force = true) =>
    request<{ ok: boolean; results: Record<string, { ok: boolean; status: string; message: string }>; user: AccountUser }>(
      `/api/sync?source=${source}&force=${force}`,
      { method: 'POST' }
    ),

  getSyncLogs: () => request<{ logs: SyncLogItem[] }>('/api/sync/logs'),

  getAccount: () => request<{ user: AccountUser; system: SystemInfo }>('/api/account'),

  connectProfiles: (payload: {
    github_username?: string;
    leetcode_username?: string;
    display_name?: string;
    email?: string;
  }) =>
    request<{
      ok: boolean;
      user: AccountUser;
      sync: Record<string, { ok: boolean; status: string; message: string }>;
    }>('/api/account/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  disconnectOAuth: () => request<{ ok: boolean; message: string }>('/api/auth/github/disconnect', { method: 'POST' }),

  getRepos: () => request<{ repos: GitHubRepoItem[] }>('/api/github/repos'),
  getEvents: () => request<{ events: GitHubEventItem[] }>('/api/github/events'),
  getPRs: () => request<{ prs: GitHubPRItem[] }>('/api/github/prs'),
  getGitOps: () => request<{ operations: GitOpItem[] }>('/api/github/git-ops'),

  createRepo: (payload: { name: string; description?: string; private: boolean; auto_init: boolean; confirmed: boolean }) =>
    request<{ ok: boolean; message: string }>('/api/github/repos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRepo: (
    repoName: string,
    payload: { description?: string; homepage?: string; topics?: string[]; private?: boolean; confirmed: boolean }
  ) =>
    request<{ ok: boolean; message: string }>(`/api/github/repos/${encodeURIComponent(repoName)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  commitFile: (
    repoName: string,
    payload: { path: string; content: string; commit_message: string; branch: string; confirmed: boolean }
  ) =>
    request<{ ok: boolean; message: string; url?: string }>(
      `/api/github/repos/${encodeURIComponent(repoName)}/file`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  getRecommendations: () =>
    request<{ status: string; weak_topics: TopicStat[]; problems: ProblemRecommendation[] }>(
      '/api/leetcode/recommendations'
    ),

  getAutomation: () => request<{ settings: AutomationConfig }>('/api/automation'),
  updateAutomation: (payload: Partial<AutomationConfig>) =>
    request<{ ok: boolean; settings: AutomationConfig }>('/api/automation', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  runAutomationChecks: () =>
    request<{ ok: boolean; generated_count: number; generated: Array<{ category: string; title: string; message: string }> }>(
      '/api/automation/run-checks',
      { method: 'POST' }
    ),

  getNotifications: () => request<{ unread_count: number; notifications: NotificationItem[] }>('/api/notifications'),
  markRead: (id: number) => request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  getInsights: () => request<{ provider: string; insights: AIInsightItem[] }>('/api/ai/insights'),
  generateInsight: (kind: string, prompt?: string) =>
    request<{ ok: boolean; insight: AIInsightItem }>('/api/ai/generate', {
      method: 'POST',
      body: JSON.stringify({ kind, prompt }),
    }),
  deleteInsight: (id: number) => request<{ ok: boolean }>(`/api/ai/insights/${id}`, { method: 'DELETE' }),
};
