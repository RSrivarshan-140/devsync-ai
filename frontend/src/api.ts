import { Capacitor } from '@capacitor/core';
import { mobileEngine } from './mobileEngine';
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
const USE_MOBILE_DIRECT = Capacitor.isNativePlatform() && !API_BASE;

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
  isStandaloneMobile: USE_MOBILE_DIRECT,
  oauthLoginUrl: `${API_BASE}/api/auth/github/login`,

  getDashboard: (): Promise<DashboardData> =>
    USE_MOBILE_DIRECT ? mobileEngine.getDashboard() : request<DashboardData>('/api/dashboard'),

  sync: (source: 'all' | 'github' | 'leetcode' = 'all', force = true) =>
    USE_MOBILE_DIRECT
      ? mobileEngine.sync(source)
      : request<{ ok: boolean; results: Record<string, { ok: boolean; status: string; message: string }>; user: AccountUser }>(
          `/api/sync?source=${source}&force=${force}`,
          { method: 'POST' }
        ),

  getSyncLogs: (): Promise<{ logs: SyncLogItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getSyncLogs()) : request<{ logs: SyncLogItem[] }>('/api/sync/logs'),

  getAccount: (): Promise<{ user: AccountUser; system: SystemInfo }> =>
    USE_MOBILE_DIRECT ? mobileEngine.getAccount() : request<{ user: AccountUser; system: SystemInfo }>('/api/account'),

  connectProfiles: (payload: {
    github_username?: string;
    leetcode_username?: string;
    display_name?: string;
    email?: string;
  }) =>
    USE_MOBILE_DIRECT
      ? mobileEngine.connectProfiles(payload)
      : request<{
          ok: boolean;
          user: AccountUser;
          sync: Record<string, { ok: boolean; status: string; message: string }>;
        }>('/api/account/connect', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),

  disconnectOAuth: () =>
    USE_MOBILE_DIRECT
      ? Promise.resolve({ ok: true, message: 'OAuth requires the hosted backend.' })
      : request<{ ok: boolean; message: string }>('/api/auth/github/disconnect', { method: 'POST' }),

  getRepos: (): Promise<{ repos: GitHubRepoItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getRepos()) : request<{ repos: GitHubRepoItem[] }>('/api/github/repos'),
  getEvents: (): Promise<{ events: GitHubEventItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getEvents()) : request<{ events: GitHubEventItem[] }>('/api/github/events'),
  getPRs: (): Promise<{ prs: GitHubPRItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getPRs()) : request<{ prs: GitHubPRItem[] }>('/api/github/prs'),
  getGitOps: (): Promise<{ operations: GitOpItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getGitOps()) : request<{ operations: GitOpItem[] }>('/api/github/git-ops'),

  createRepo: (payload: { name: string; description?: string; private: boolean; auto_init: boolean; confirmed: boolean }) =>
    USE_MOBILE_DIRECT
      ? Promise.reject(new Error('GitHub OAuth backend required to create repositories.'))
      : request<{ ok: boolean; message: string }>('/api/github/repos', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),

  updateRepo: (
    repoName: string,
    payload: { description?: string; homepage?: string; topics?: string[]; private?: boolean; confirmed: boolean }
  ) =>
    USE_MOBILE_DIRECT
      ? Promise.reject(new Error('GitHub OAuth backend required to update repositories.'))
      : request<{ ok: boolean; message: string }>(`/api/github/repos/${encodeURIComponent(repoName)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),

  commitFile: (
    repoName: string,
    payload: { path: string; content: string; commit_message: string; branch: string; confirmed: boolean }
  ) =>
    USE_MOBILE_DIRECT
      ? Promise.reject(new Error('GitHub OAuth backend required to commit files.'))
      : request<{ ok: boolean; message: string; url?: string }>(
          `/api/github/repos/${encodeURIComponent(repoName)}/file`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          }
        ),

  getRecommendations: (): Promise<{ status: string; weak_topics: TopicStat[]; problems: ProblemRecommendation[] }> =>
    USE_MOBILE_DIRECT
      ? Promise.resolve(mobileEngine.getRecommendations())
      : request<{ status: string; weak_topics: TopicStat[]; problems: ProblemRecommendation[] }>(
          '/api/leetcode/recommendations'
        ),

  getAutomation: (): Promise<{ settings: AutomationConfig }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getAutomation()) : request<{ settings: AutomationConfig }>('/api/automation'),
  updateAutomation: (payload: Partial<AutomationConfig>) =>
    USE_MOBILE_DIRECT
      ? Promise.resolve(mobileEngine.updateAutomation(patchOrEmpty(payload)))
      : request<{ ok: boolean; settings: AutomationConfig }>('/api/automation', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
  runAutomationChecks: () =>
    USE_MOBILE_DIRECT
      ? Promise.resolve(mobileEngine.runChecks())
      : request<{ ok: boolean; generated_count: number; generated: Array<{ category: string; title: string; message: string }> }>(
          '/api/automation/run-checks',
          { method: 'POST' }
        ),

  getNotifications: (): Promise<{ unread_count: number; notifications: NotificationItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getNotifications()) : request<{ unread_count: number; notifications: NotificationItem[] }>('/api/notifications'),
  markRead: (id: number) =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.markRead(id)) : request<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.markAllRead()) : request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  getInsights: (): Promise<{ provider: string; insights: AIInsightItem[] }> =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.getInsights()) : request<{ provider: string; insights: AIInsightItem[] }>('/api/ai/insights'),
  generateInsight: (kind: string, prompt?: string) =>
    USE_MOBILE_DIRECT
      ? Promise.resolve(mobileEngine.generateInsight(kind, prompt))
      : request<{ ok: boolean; insight: AIInsightItem }>('/api/ai/generate', {
          method: 'POST',
          body: JSON.stringify({ kind, prompt }),
        }),
  deleteInsight: (id: number) =>
    USE_MOBILE_DIRECT ? Promise.resolve(mobileEngine.deleteInsight(id)) : request<{ ok: boolean }>(`/api/ai/insights/${id}`, { method: 'DELETE' }),
};

function patchOrEmpty<T>(v: T): T {
  return v;
}
