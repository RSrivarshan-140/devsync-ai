import type {
  AIInsightItem,
  AccountUser,
  Achievement,
  AutomationConfig,
  ConnectionStatus,
  ContestHistoryItem,
  DailyPoint,
  DashboardData,
  GitHubEventItem,
  GitHubPRItem,
  GitHubRepoItem,
  HeatmapPoint,
  LanguageItem,
  NotificationItem,
  ProblemRecommendation,
  RecentSubmission,
  StaleRepo,
  StreakInfo,
  SyncLogItem,
  SystemInfo,
  TopicStat,
  WeeklyPoint,
} from './types';

const STORAGE_KEY = 'devsync_mobile_state_v1';
const DEFAULT_GH = 'RSrivarshan-140';
const DEFAULT_LC = 'R-SRIVARSHAN01';

const GH_API = 'https://api.github.com';
const CONTRIB_API = 'https://github-contributions-api.jogruber.de/v4';
const LC_PRIMARY = 'https://leetcode-api-faisalshohag.vercel.app';
const LC_SECONDARY = 'https://alfa-leetcode-api.onrender.com';

const CURATED_PROBLEMS: Record<string, Array<{ title: string; slug: string; difficulty: string; topic: string }>> = {
  Array: [
    { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Array' },
    { title: 'Product of Array Except Self', slug: 'product-of-array-except-self', difficulty: 'Medium', topic: 'Array' },
    { title: 'Trapping Rain Water', slug: 'trapping-rain-water', difficulty: 'Hard', topic: 'Array' },
  ],
  'Hash Table': [
    { title: 'Group Anagrams', slug: 'group-anagrams', difficulty: 'Medium', topic: 'Hash Table' },
    { title: 'Subarray Sum Equals K', slug: 'subarray-sum-equals-k', difficulty: 'Medium', topic: 'Hash Table' },
  ],
  'Dynamic Programming': [
    { title: 'Climbing Stairs', slug: 'climbing-stairs', difficulty: 'Easy', topic: 'Dynamic Programming' },
    { title: 'Coin Change', slug: 'coin-change', difficulty: 'Medium', topic: 'Dynamic Programming' },
    { title: 'Longest Increasing Subsequence', slug: 'longest-increasing-subsequence', difficulty: 'Medium', topic: 'Dynamic Programming' },
  ],
  'Binary Search': [
    { title: 'Binary Search', slug: 'binary-search', difficulty: 'Easy', topic: 'Binary Search' },
    { title: 'Search in Rotated Sorted Array', slug: 'search-in-rotated-sorted-array', difficulty: 'Medium', topic: 'Binary Search' },
  ],
  'Sliding Window': [
    { title: 'Best Time to Buy and Sell Stock', slug: 'best-time-to-buy-and-sell-stock', difficulty: 'Easy', topic: 'Sliding Window' },
    { title: 'Longest Substring Without Repeating Characters', slug: 'longest-substring-without-repeating-characters', difficulty: 'Medium', topic: 'Sliding Window' },
  ],
  Graph: [
    { title: 'Number of Islands', slug: 'number-of-islands', difficulty: 'Medium', topic: 'Graph' },
    { title: 'Course Schedule', slug: 'course-schedule', difficulty: 'Medium', topic: 'Graph' },
  ],
  Tree: [
    { title: 'Maximum Depth of Binary Tree', slug: 'maximum-depth-of-binary-tree', difficulty: 'Easy', topic: 'Tree' },
    { title: 'Lowest Common Ancestor of a Binary Tree', slug: 'lowest-common-ancestor-of-a-binary-tree', difficulty: 'Medium', topic: 'Tree' },
  ],
  'Two Pointers': [
    { title: 'Valid Palindrome', slug: 'valid-palindrome', difficulty: 'Easy', topic: 'Two Pointers' },
    { title: '3Sum', slug: '3sum', difficulty: 'Medium', topic: 'Two Pointers' },
  ],
};

interface ContribDay {
  date: string;
  count: number;
  level: number;
}

interface StoredLeetCodeData {
  username: string;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  total_questions: number | null;
  total_easy: number | null;
  total_medium: number | null;
  total_hard: number | null;
  ranking: number | null;
  contribution_point: number | null;
  reputation: number | null;
  acceptance_rate: number | null;
  contest_rating: number | null;
  contest_global_ranking: number | null;
  contest_total_participants: number | null;
  contests_attended: number | null;
  contest_top_percentage: number | null;
  contest_history: ContestHistoryItem[];
  recent_submissions: RecentSubmission[];
  topic_stats: TopicStat[];
  submission_calendar: Record<string, number>;
  source: string;
}

interface MobileState {
  user: AccountUser;
  repos: GitHubRepoItem[];
  events: GitHubEventItem[];
  prs: GitHubPRItem[];
  contribs: ContribDay[];
  ghFollowers: number | null;
  ghFollowing: number | null;
  ghPublicRepos: number | null;
  ghContribsSource: string | null;
  lc: StoredLeetCodeData | null;
  automation: AutomationConfig;
  notifications: NotificationItem[];
  syncLogs: SyncLogItem[];
  insights: AIInsightItem[];
  nextId: number;
}

function defaultState(): MobileState {
  return {
    user: {
      id: 1,
      display_name: 'Developer',
      email: null,
      github_username: DEFAULT_GH,
      github_name: null,
      github_avatar: null,
      github_bio: null,
      github_location: null,
      github_blog: null,
      github_company: null,
      github_profile_url: `https://github.com/${DEFAULT_GH}`,
      github_oauth_connected: false,
      github_oauth_scopes: null,
      github_status: 'unconfigured',
      github_error: null,
      github_last_synced_at: null,
      github_rate_limit_remaining: null,
      github_rate_limit_total: null,
      github_rate_limit_reset_at: null,
      leetcode_username: DEFAULT_LC,
      leetcode_status: 'unconfigured',
      leetcode_error: null,
      leetcode_source: null,
      leetcode_last_synced_at: null,
    },
    repos: [],
    events: [],
    prs: [],
    contribs: [],
    ghFollowers: null,
    ghFollowing: null,
    ghPublicRepos: null,
    ghContribsSource: null,
    lc: null,
    automation: {
      sync_enabled: true,
      sync_interval_hours: 6,
      daily_reminder_enabled: true,
      daily_reminder_time: '20:00',
      weekly_summary_enabled: true,
      weekly_summary_day: 'sunday',
      inactivity_alert_days: 3,
      repo_stale_alert_days: 30,
      daily_goal_github: 2,
      daily_goal_leetcode: 2,
      notify_on_decrease: true,
      last_daily_report_at: null,
      last_weekly_summary_at: null,
    },
    notifications: [],
    syncLogs: [],
    insights: [],
    nextId: 1,
  };
}

function loadState(): MobileState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MobileState>;
      return { ...defaultState(), ...parsed, user: { ...defaultState().user, ...(parsed.user || {}) } };
    }
  } catch {
    // ignore corrupt cache
  }
  return defaultState();
}

function saveState(state: MobileState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function labelDate(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function computeStreaks(dayMap: Record<string, number>): StreakInfo {
  const active = Object.entries(dayMap)
    .filter(([, c]) => c > 0)
    .map(([d]) => d)
    .sort();
  if (!Object.keys(dayMap).length) {
    return { current: null, longest: null, active_days: null, last_active_date: null };
  }
  if (!active.length) {
    return { current: 0, longest: 0, active_days: 0, last_active_date: null };
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < active.length; i++) {
    const prev = new Date(`${active[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${active[i]}T00:00:00Z`).getTime();
    if (Math.round((curr - prev) / 86400000) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }
  const set = new Set(active);
  const now = new Date();
  const todayStr = isoDate(now);
  const yest = new Date(now.getTime() - 86400000);
  const yestStr = isoDate(yest);
  let cursor: Date | null = set.has(todayStr) ? new Date(`${todayStr}T00:00:00Z`) : set.has(yestStr) ? new Date(`${yestStr}T00:00:00Z`) : null;
  let current = 0;
  while (cursor && set.has(isoDate(cursor))) {
    current += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return { current, longest, active_days: active.length, last_active_date: active[active.length - 1] };
}

function summarizeEvent(ev: Record<string, unknown>): { summary: string; commits: number } {
  const etype = String(ev.type || 'Event');
  const payload = (ev.payload || {}) as Record<string, unknown>;
  const repo = String(((ev.repo || {}) as Record<string, unknown>).name || '');
  if (etype === 'PushEvent') {
    const commitsArr = Array.isArray(payload.commits) ? payload.commits : [];
    const size = Number(payload.size || commitsArr.length || 0);
    const branch = String(payload.ref || '').replace('refs/heads/', '');
    return {
      summary: size ? `Pushed ${size} commit${size !== 1 ? 's' : ''} to ${branch || 'branch'}` : `Updated ${branch || 'branch'} in ${repo}`,
      commits: size,
    };
  }
  if (etype === 'CreateEvent') {
    return { summary: `Created ${String(payload.ref_type || 'resource')} ${String(payload.ref || '')}`.trim() + ` in ${repo}`, commits: 0 };
  }
  if (etype === 'WatchEvent') return { summary: `Starred ${repo}`, commits: 0 };
  if (etype === 'ForkEvent') return { summary: `Forked ${repo}`, commits: 0 };
  if (etype === 'PullRequestEvent') return { summary: `${String(payload.action || 'Updated')} PR in ${repo}`, commits: 0 };
  if (etype === 'MemberEvent') return { summary: `Updated collaborator on ${repo}`, commits: 0 };
  return { summary: `${etype.replace('Event', '')} in ${repo}`, commits: 0 };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 15000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function syncGitHub(state: MobileState): Promise<{ ok: boolean; status: string; message: string }> {
  const started = Date.now();
  const username = (state.user.github_username || '').trim();
  if (!username) {
    state.user.github_status = 'unconfigured';
    state.user.github_error = 'No GitHub username configured.';
    return { ok: false, status: 'unconfigured', message: state.user.github_error };
  }
  try {
    const profRes = await fetchJsonWithTimeout(`${GH_API}/users/${encodeURIComponent(username)}`);
    const rem = profRes.headers.get('X-RateLimit-Remaining');
    const tot = profRes.headers.get('X-RateLimit-Limit');
    if (rem && /^\d+$/.test(rem)) state.user.github_rate_limit_remaining = Number(rem);
    if (tot && /^\d+$/.test(tot)) state.user.github_rate_limit_total = Number(tot);

    if (profRes.status === 404) {
      state.user.github_status = 'not_found';
      state.user.github_error = `GitHub user '${username}' not found.`;
      return { ok: false, status: 'not_found', message: state.user.github_error };
    }
    if (profRes.status === 403 && state.user.github_rate_limit_remaining === 0) {
      state.user.github_status = 'rate_limited';
      state.user.github_error = 'GitHub API rate limit reached (60/hr). Try again shortly.';
      return { ok: false, status: 'rate_limited', message: state.user.github_error };
    }
    if (!profRes.ok) {
      state.user.github_status = 'error';
      state.user.github_error = `GitHub API returned HTTP ${profRes.status}.`;
      return { ok: false, status: 'error', message: state.user.github_error };
    }

    const prof = (await profRes.json()) as Record<string, unknown>;
    state.user.github_username = String(prof.login || username);
    state.user.github_name = (prof.name as string) || null;
    state.user.github_avatar = (prof.avatar_url as string) || null;
    state.user.github_bio = (prof.bio as string) || null;
    state.user.github_location = (prof.location as string) || null;
    state.user.github_blog = (prof.blog as string) || null;
    state.user.github_company = (prof.company as string) || null;
    state.user.github_profile_url = (prof.html_url as string) || `https://github.com/${username}`;
    state.ghFollowers = Number(prof.followers || 0);
    state.ghFollowing = Number(prof.following || 0);
    state.ghPublicRepos = Number(prof.public_repos || 0);

    // Repos, Events, PRs, Contributions in parallel
    const [reposRes, eventsRes, prsRes, contribRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${GH_API}/users/${encodeURIComponent(state.user.github_username)}/repos?per_page=100&sort=updated`),
      fetchJsonWithTimeout(`${GH_API}/users/${encodeURIComponent(state.user.github_username)}/events/public?per_page=60`),
      fetchJsonWithTimeout(`${GH_API}/search/issues?q=author:${encodeURIComponent(state.user.github_username)}+type:pr&per_page=25&sort=updated`),
      fetchJsonWithTimeout(`${CONTRIB_API}/${encodeURIComponent(state.user.github_username)}?y=last`),
    ]);

    if (reposRes.status === 'fulfilled' && reposRes.value.ok) {
      const rr = (await reposRes.value.json()) as Array<Record<string, unknown>>;
      state.repos = rr.map((item, idx) => ({
        id: Number(item.id || idx),
        name: String(item.name || ''),
        full_name: String(item.full_name || ''),
        description: (item.description as string) || null,
        html_url: String(item.html_url || ''),
        homepage: (item.homepage as string) || null,
        language: (item.language as string) || null,
        stargazers_count: Number(item.stargazers_count || 0),
        forks_count: Number(item.forks_count || 0),
        open_issues_count: Number(item.open_issues_count || 0),
        size_kb: Number(item.size || 0),
        is_private: Boolean(item.private),
        is_fork: Boolean(item.fork),
        default_branch: (item.default_branch as string) || 'main',
        license_name: ((item.license as Record<string, unknown> | null)?.spdx_id as string) || null,
        topics: Array.isArray(item.topics) ? (item.topics as string[]) : [],
        pushed_at: (item.pushed_at as string) || null,
        updated_at: (item.updated_at as string) || null,
        created_at: (item.created_at as string) || null,
      }));
    }

    if (eventsRes.status === 'fulfilled' && eventsRes.value.ok) {
      const er = (await eventsRes.value.json()) as Array<Record<string, unknown>>;
      state.events = er.map((ev, idx) => {
        const s = summarizeEvent(ev);
        return {
          id: idx + 1,
          event_type: String(ev.type || 'Event'),
          repo_name: String(((ev.repo || {}) as Record<string, unknown>).name || ''),
          summary: s.summary,
          commit_count: s.commits,
          created_at: String(ev.created_at || ''),
        };
      });
    }

    if (prsRes.status === 'fulfilled' && prsRes.value.ok) {
      const prBody = (await prsRes.value.json()) as { items?: Array<Record<string, unknown>> };
      state.prs = (prBody.items || []).map((pr, idx) => {
        const rUrl = String(pr.repository_url || '');
        const parts = rUrl.split('/');
        return {
          id: idx + 1,
          pr_number: Number(pr.number || 0),
          repo_full_name: parts.length >= 2 ? `${parts[parts.length - 2]}/${parts[parts.length - 1]}` : '',
          title: String(pr.title || 'Pull Request'),
          state: String(pr.state || 'open'),
          html_url: String(pr.html_url || ''),
          created_at: String(pr.created_at || ''),
          closed_at: (pr.closed_at as string) || null,
        };
      });
    }

    if (contribRes.status === 'fulfilled' && contribRes.value.ok) {
      const cb = (await contribRes.value.json()) as { contributions?: ContribDay[] };
      if (Array.isArray(cb.contributions)) {
        state.contribs = cb.contributions.map((c) => ({
          date: String(c.date),
          count: Number(c.count || 0),
          level: Number(c.level || 0),
        }));
        state.ghContribsSource = 'GitHub Public Contributions Calendar';
      }
    }

    state.user.github_status = 'connected';
    state.user.github_error = null;
    state.user.github_last_synced_at = new Date().toISOString();
    const msg = `Synced GitHub @${state.user.github_username} (${state.ghPublicRepos} repos)`;
    state.syncLogs.unshift({
      id: state.nextId++,
      source: 'github',
      trigger: 'mobile',
      status: 'success',
      message: msg,
      duration_ms: Date.now() - started,
      created_at: new Date().toISOString(),
    });
    state.syncLogs = state.syncLogs.slice(0, 30);
    return { ok: true, status: 'connected', message: msg };
  } catch (e) {
    const err = e instanceof Error ? e.message : 'Network error syncing GitHub';
    state.user.github_status = 'unavailable';
    state.user.github_error = err;
    state.syncLogs.unshift({
      id: state.nextId++,
      source: 'github',
      trigger: 'mobile',
      status: 'error',
      message: err,
      duration_ms: Date.now() - started,
      created_at: new Date().toISOString(),
    });
    return { ok: false, status: 'unavailable', message: err };
  }
}

function parseCalendar(raw: unknown): Record<string, number> {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const ts = Number(k);
    if (!Number.isFinite(ts)) continue;
    const ds = isoDate(new Date(ts * 1000));
    out[ds] = (out[ds] || 0) + Number(v || 0);
  }
  return out;
}

async function syncLeetCode(state: MobileState): Promise<{ ok: boolean; status: string; message: string }> {
  const started = Date.now();
  const username = (state.user.leetcode_username || '').trim();
  if (!username) {
    state.user.leetcode_status = 'unconfigured';
    state.user.leetcode_error = 'No LeetCode username configured.';
    return { ok: false, status: 'unconfigured', message: state.user.leetcode_error };
  }

  try {
    const res = await fetchJsonWithTimeout(`${LC_PRIMARY}/${encodeURIComponent(username)}`);
    if (res.status === 429) {
      state.user.leetcode_status = 'rate_limited';
      state.user.leetcode_error = 'LeetCode public API rate limit reached (HTTP 429).';
      return { ok: false, status: 'rate_limited', message: state.user.leetcode_error };
    }
    if (res.status === 404) {
      state.user.leetcode_status = 'not_found';
      state.user.leetcode_error = `LeetCode user '${username}' was not found.`;
      return { ok: false, status: 'not_found', message: state.user.leetcode_error };
    }
    if (!res.ok) {
      state.user.leetcode_status = 'unavailable';
      state.user.leetcode_error = `LeetCode API returned HTTP ${res.status}.`;
      return { ok: false, status: 'unavailable', message: state.user.leetcode_error };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const errs = Array.isArray(data.errors) ? (data.errors as Array<{ message?: string }>) : [];
    if (errs.some((e) => String(e.message || '').toLowerCase().includes('does not exist'))) {
      state.user.leetcode_status = 'not_found';
      state.user.leetcode_error = `LeetCode username '${username}' was not found on LeetCode.`;
      state.user.leetcode_last_synced_at = new Date().toISOString();
      return { ok: false, status: 'not_found', message: state.user.leetcode_error };
    }
    if (data.totalSolved === undefined || data.totalSolved === null) {
      state.user.leetcode_status = 'unavailable';
      state.user.leetcode_error = 'Upstream API did not return solved counts.';
      return { ok: false, status: 'unavailable', message: state.user.leetcode_error };
    }

    let acceptance: number | null = null;
    try {
      const mStats = data.matchedUserStats as {
        acSubmissionNum?: Array<{ difficulty: string; submissions: number }>;
        totalSubmissionNum?: Array<{ difficulty: string; submissions: number }>;
      };
      const ac = mStats?.acSubmissionNum?.find((x) => x.difficulty === 'All')?.submissions;
      const tot = mStats?.totalSubmissionNum?.find((x) => x.difficulty === 'All')?.submissions;
      if (ac !== undefined && tot) acceptance = Math.round((ac / tot) * 1000) / 10;
    } catch {
      acceptance = null;
    }

    const recentRaw = Array.isArray(data.recentSubmissions) ? (data.recentSubmissions as Array<Record<string, unknown>>) : [];
    const lcData: StoredLeetCodeData = {
      username,
      total_solved: Number(data.totalSolved || 0),
      easy_solved: Number(data.easySolved || 0),
      medium_solved: Number(data.mediumSolved || 0),
      hard_solved: Number(data.hardSolved || 0),
      total_questions: typeof data.totalQuestions === 'number' ? data.totalQuestions : null,
      total_easy: typeof data.totalEasy === 'number' ? data.totalEasy : null,
      total_medium: typeof data.totalMedium === 'number' ? data.totalMedium : null,
      total_hard: typeof data.totalHard === 'number' ? data.totalHard : null,
      ranking: typeof data.ranking === 'number' && data.ranking > 0 ? data.ranking : null,
      contribution_point: typeof data.contributionPoint === 'number' ? data.contributionPoint : null,
      reputation: typeof data.reputation === 'number' ? data.reputation : null,
      acceptance_rate: acceptance,
      contest_rating: null,
      contest_global_ranking: null,
      contest_total_participants: null,
      contests_attended: null,
      contest_top_percentage: null,
      contest_history: [],
      recent_submissions: recentRaw.slice(0, 20).map((r) => ({
        title: String(r.title || 'Unknown'),
        titleSlug: String(r.titleSlug || ''),
        timestamp: r.timestamp ? new Date(Number(r.timestamp) * 1000).toISOString() : null,
        statusDisplay: String(r.statusDisplay || 'Unknown'),
        lang: String(r.lang || ''),
      })),
      topic_stats: [],
      submission_calendar: parseCalendar(data.submissionCalendar),
      source: 'leetcode-api-faisalshohag',
    };

    // Best-effort secondary enrichment (contest & skills)
    const [contestRes, skillRes] = await Promise.allSettled([
      fetchJsonWithTimeout(`${LC_SECONDARY}/${encodeURIComponent(username)}/contest`, 10000),
      fetchJsonWithTimeout(`${LC_SECONDARY}/${encodeURIComponent(username)}/skill`, 10000),
    ]);
    if (contestRes.status === 'fulfilled' && contestRes.value.ok) {
      const cd = (await contestRes.value.json()) as Record<string, unknown>;
      if (!Array.isArray(cd.errors)) {
        if (typeof cd.contestRating === 'number') lcData.contest_rating = Math.round(cd.contestRating * 10) / 10;
        if (typeof cd.contestGlobalRanking === 'number') lcData.contest_global_ranking = cd.contestGlobalRanking;
        if (typeof cd.totalParticipants === 'number') lcData.contest_total_participants = cd.totalParticipants;
        if (typeof cd.contestAttend === 'number') lcData.contests_attended = cd.contestAttend;
        if (typeof cd.contestTopPercentage === 'number') lcData.contest_top_percentage = Math.round(cd.contestTopPercentage * 100) / 100;
        if (Array.isArray(cd.contestParticipation)) {
          lcData.contest_history = (cd.contestParticipation as Array<Record<string, unknown>>).slice(-20).map((p) => {
            const c = (p.contest || {}) as Record<string, unknown>;
            return {
              title: String(c.title || 'Contest'),
              startTime: typeof c.startTime === 'number' ? c.startTime : null,
              rating: Math.round(Number(p.rating || 0) * 10) / 10,
              ranking: typeof p.ranking === 'number' ? p.ranking : null,
              problemsSolved: typeof p.problemsSolved === 'number' ? p.problemsSolved : null,
              totalProblems: typeof p.totalProblems === 'number' ? p.totalProblems : null,
            };
          });
        }
      }
    }
    if (skillRes.status === 'fulfilled' && skillRes.value.ok) {
      const sd = (await skillRes.value.json()) as Record<string, unknown>;
      const topics: TopicStat[] = [];
      for (const [k, label] of [
        ['fundamental', 'Fundamental'],
        ['intermediate', 'Intermediate'],
        ['advanced', 'Advanced'],
      ] as const) {
        const list = Array.isArray(sd[k]) ? (sd[k] as Array<Record<string, unknown>>) : [];
        for (const t of list) {
          if (t.tagName) {
            topics.push({
              tag: String(t.tagName),
              slug: String(t.tagSlug || ''),
              level: label,
              solved: Number(t.problemsSolved || 0),
            });
          }
        }
      }
      if (topics.length) lcData.topic_stats = topics.sort((a, b) => b.solved - a.solved);
    }

    state.lc = lcData;
    state.user.leetcode_status = 'connected';
    state.user.leetcode_error = null;
    state.user.leetcode_source = lcData.source;
    state.user.leetcode_last_synced_at = new Date().toISOString();
    const msg = `Synced LeetCode @${username} (${lcData.total_solved} solved)`;
    state.syncLogs.unshift({
      id: state.nextId++,
      source: 'leetcode',
      trigger: 'mobile',
      status: 'success',
      message: msg,
      duration_ms: Date.now() - started,
      created_at: new Date().toISOString(),
    });
    state.syncLogs = state.syncLogs.slice(0, 30);
    return { ok: true, status: 'connected', message: msg };
  } catch (e) {
    const err = e instanceof Error ? e.message : 'Network error syncing LeetCode';
    state.user.leetcode_status = 'unavailable';
    state.user.leetcode_error = err;
    state.syncLogs.unshift({
      id: state.nextId++,
      source: 'leetcode',
      trigger: 'mobile',
      status: 'error',
      message: err,
      duration_ms: Date.now() - started,
      created_at: new Date().toISOString(),
    });
    return { ok: false, status: 'unavailable', message: err };
  }
}

function getRecommendations(weakTopics: TopicStat[]): ProblemRecommendation[] {
  const recs: ProblemRecommendation[] = [];
  const seen = new Set<string>();
  for (const t of weakTopics) {
    for (const [k, probs] of Object.entries(CURATED_PROBLEMS)) {
      if (k.toLowerCase().includes(t.tag.toLowerCase()) || t.tag.toLowerCase().includes(k.toLowerCase())) {
        for (const p of probs.slice(0, 2)) {
          if (!seen.has(p.slug)) {
            seen.add(p.slug);
            recs.push({ ...p, url: `https://leetcode.com/problems/${p.slug}/`, reason: `Low solved count in ${t.tag} (${t.solved} solved).` });
          }
        }
      }
    }
  }
  for (const key of ['Array', 'Two Pointers', 'Sliding Window', 'Binary Search', 'Dynamic Programming', 'Graph']) {
    for (const p of CURATED_PROBLEMS[key]) {
      if (recs.length >= 9) break;
      if (!seen.has(p.slug)) {
        seen.add(p.slug);
        recs.push({ ...p, url: `https://leetcode.com/problems/${p.slug}/`, reason: 'Core placement & interview pattern.' });
      }
    }
  }
  return recs.slice(0, 9);
}

function buildDashboard(state: MobileState): DashboardData {
  const today = new Date();
  const ghHasCal = state.contribs.length > 0;
  const ghMap: Record<string, number> = {};
  const ghLevelMap: Record<string, number> = {};
  for (const c of state.contribs) {
    ghMap[c.date] = c.count;
    ghLevelMap[c.date] = c.level;
  }
  const lc = state.lc && state.lc.username.toLowerCase() === (state.user.leetcode_username || '').toLowerCase() ? state.lc : null;
  const lcHasCal = Boolean(lc && Object.keys(lc.submission_calendar).length > 0);
  const lcMap: Record<string, number> = lc ? lc.submission_calendar : {};

  const combinedMap: Record<string, number> = {};
  if (ghHasCal || lcHasCal) {
    const keys = new Set([...Object.keys(ghMap), ...Object.keys(lcMap)]);
    keys.forEach((k) => {
      combinedMap[k] = (ghMap[k] || 0) + (lcMap[k] || 0);
    });
  }

  const ghStreaks = ghHasCal ? computeStreaks(ghMap) : { current: null, longest: null, active_days: null, last_active_date: null };
  const lcStreaks = lcHasCal ? computeStreaks(lcMap) : { current: null, longest: null, active_days: null, last_active_date: null };
  const combStreaks = Object.keys(combinedMap).length ? computeStreaks(combinedMap) : { current: null, longest: null, active_days: null, last_active_date: null };

  const daily30d: DailyPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const ds = isoDate(d);
    const gv = ghHasCal ? ghMap[ds] || 0 : null;
    const lv = lcHasCal ? lcMap[ds] || 0 : null;
    daily30d.push({
      date: ds,
      label: labelDate(d),
      github: gv,
      leetcode: lv,
      total: gv !== null || lv !== null ? (gv || 0) + (lv || 0) : null,
    });
  }

  const weekly12w: WeeklyPoint[] = [];
  for (let w = 11; w >= 0; w--) {
    const end = new Date(today.getTime() - w * 7 * 86400000);
    const start = new Date(end.getTime() - 6 * 86400000);
    let gs = 0;
    let ls = 0;
    for (let o = 0; o < 7; o++) {
      const ds = isoDate(new Date(start.getTime() + o * 86400000));
      if (ghHasCal) gs += ghMap[ds] || 0;
      if (lcHasCal) ls += lcMap[ds] || 0;
    }
    weekly12w.push({
      week: labelDate(start),
      start: isoDate(start),
      end: isoDate(end),
      github: ghHasCal ? gs : null,
      leetcode: lcHasCal ? ls : null,
      total: ghHasCal || lcHasCal ? (ghHasCal ? gs : 0) + (lcHasCal ? ls : 0) : null,
    });
  }

  const sumDays = (map: Record<string, number>, from: number, to: number) => {
    let s = 0;
    for (let i = from; i < to; i++) s += map[isoDate(new Date(today.getTime() - i * 86400000))] || 0;
    return s;
  };
  const gh7 = ghHasCal ? sumDays(ghMap, 0, 7) : null;
  const ghPrev7 = ghHasCal ? sumDays(ghMap, 7, 14) : null;
  const gh30 = ghHasCal ? sumDays(ghMap, 0, 30) : null;
  const ghYear = ghHasCal ? Object.values(ghMap).reduce((a, b) => a + b, 0) : null;
  const lc7 = lcHasCal ? sumDays(lcMap, 0, 7) : null;
  const lcPrev7 = lcHasCal ? sumDays(lcMap, 7, 14) : null;
  const lc30 = lcHasCal ? sumDays(lcMap, 0, 30) : null;

  const langCounts: Record<string, number> = {};
  for (const r of state.repos) {
    if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
  }
  const totalLang = Object.values(langCounts).reduce((a, b) => a + b, 0) || 1;
  const languages: LanguageItem[] = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count, percentage: Math.round((count / totalLang) * 1000) / 10 }));

  const heatmap: HeatmapPoint[] = [];
  for (let i = 364; i >= 0; i--) {
    const ds = isoDate(new Date(today.getTime() - i * 86400000));
    const gc = ghHasCal ? ghMap[ds] || 0 : null;
    const lcC = lcHasCal ? lcMap[ds] || 0 : null;
    const tot = (gc || 0) + (lcC || 0);
    heatmap.push({
      date: ds,
      github: gc,
      githubLevel: ghHasCal ? ghLevelMap[ds] || 0 : 0,
      leetcode: lcC,
      total: ghHasCal || lcHasCal ? tot : null,
      level: tot >= 8 ? 4 : tot >= 5 ? 3 : tot >= 2 ? 2 : tot >= 1 ? 1 : 0,
    });
  }

  const staleRepos: StaleRepo[] = state.repos
    .filter((r) => !r.is_fork && r.pushed_at)
    .map((r) => ({
      name: r.name,
      full_name: r.full_name,
      days_since_push: Math.floor((Date.now() - new Date(r.pushed_at!).getTime()) / 86400000),
      pushed_at: r.pushed_at!,
      language: r.language,
      html_url: r.html_url,
    }))
    .filter((r) => r.days_since_push >= 30)
    .sort((a, b) => b.days_since_push - a.days_since_push);

  const achievements: Achievement[] = [];
  if (state.repos.length) {
    const top = [...state.repos].sort((a, b) => b.stargazers_count - a.stargazers_count)[0];
    if (top.stargazers_count >= 10) {
      achievements.push({
        id: 'stars',
        title: `${top.stargazers_count}★ on ${top.name}`,
        description: `${top.full_name} reached ${top.stargazers_count} stars.`,
        source: 'github',
        badge: 'Star Milestone',
      });
    }
    if (languages.length >= 2) {
      achievements.push({
        id: 'polyglot',
        title: `${languages.length} Active Languages`,
        description: `Repos span ${languages.slice(0, 4).map((l) => l.name).join(', ')}.`,
        source: 'github',
        badge: 'Polyglot',
      });
    }
  }
  if (lc && lc.total_solved > 0) {
    achievements.push({
      id: 'lc_solved',
      title: `${lc.total_solved} LeetCode Problems Solved`,
      description: `Easy: ${lc.easy_solved} · Medium: ${lc.medium_solved} · Hard: ${lc.hard_solved}`,
      source: 'leetcode',
      badge: 'Problem Solver',
    });
  }

  const weakTopics = lc ? [...lc.topic_stats].sort((a, b) => a.solved - b.solved).slice(0, 8) : [];
  const comps: number[] = [];
  if (ghHasCal) comps.push(Math.min(100, Math.round((daily30d.filter((d) => (d.github || 0) > 0).length / 15) * 100)));
  if (lcHasCal) comps.push(Math.min(100, Math.round((daily30d.filter((d) => (d.leetcode || 0) > 0).length / 15) * 100)));

  return {
    github: {
      status: state.user.github_status as ConnectionStatus,
      username: state.user.github_username,
      name: state.user.github_name,
      avatar: state.user.github_avatar,
      bio: state.user.github_bio,
      location: state.user.github_location,
      blog: state.user.github_blog,
      company: state.user.github_company,
      profile_url: state.user.github_profile_url,
      followers: state.ghFollowers,
      following: state.ghFollowing,
      public_repos: state.ghPublicRepos,
      tracked_repos: state.repos.length,
      total_stars: state.repos.length ? state.repos.reduce((a, r) => a + r.stargazers_count, 0) : null,
      total_forks: state.repos.length ? state.repos.reduce((a, r) => a + r.forks_count, 0) : null,
      pr_count: state.user.github_status === 'connected' ? state.prs.length : null,
      open_prs: state.user.github_status === 'connected' ? state.prs.filter((p) => p.state === 'open').length : null,
      recent_event_commits: state.events.length ? state.events.reduce((a, e) => a + e.commit_count, 0) : null,
      year_contributions: ghYear,
      last_7_days: gh7,
      prev_7_days: ghPrev7,
      last_30_days: gh30,
      streaks: ghStreaks,
      languages,
      stale_repos: staleRepos,
      contributions_source: state.ghContribsSource,
      oauth_connected: false,
      rate_limit_remaining: state.user.github_rate_limit_remaining,
      rate_limit_total: state.user.github_rate_limit_total,
      rate_limit_reset_at: state.user.github_rate_limit_reset_at,
      last_synced_at: state.user.github_last_synced_at,
      error: state.user.github_error,
      calendar_available: ghHasCal,
    },
    leetcode: {
      status: state.user.leetcode_status as ConnectionStatus,
      username: state.user.leetcode_username,
      error: state.user.leetcode_error,
      source: state.user.leetcode_source,
      last_synced_at: state.user.leetcode_last_synced_at,
      available: Boolean(lc),
      total_solved: lc?.total_solved ?? null,
      easy_solved: lc?.easy_solved ?? null,
      medium_solved: lc?.medium_solved ?? null,
      hard_solved: lc?.hard_solved ?? null,
      total_questions: lc?.total_questions ?? null,
      total_easy: lc?.total_easy ?? null,
      total_medium: lc?.total_medium ?? null,
      total_hard: lc?.total_hard ?? null,
      ranking: lc?.ranking ?? null,
      contribution_point: lc?.contribution_point ?? null,
      reputation: lc?.reputation ?? null,
      acceptance_rate: lc?.acceptance_rate ?? null,
      contest_rating: lc?.contest_rating ?? null,
      contest_global_ranking: lc?.contest_global_ranking ?? null,
      contest_total_participants: lc?.contest_total_participants ?? null,
      contests_attended: lc?.contests_attended ?? null,
      contest_top_percentage: lc?.contest_top_percentage ?? null,
      contest_history: lc?.contest_history ?? [],
      recent_submissions: lc?.recent_submissions ?? [],
      topic_stats: lc?.topic_stats ?? [],
      weak_topics: weakTopics,
      last_7_days: lc7,
      prev_7_days: lcPrev7,
      last_30_days: lc30,
      streaks: lcStreaks,
      trend: [],
      calendar_available: lcHasCal,
    },
    combined: {
      streaks: combStreaks,
      consistency_score: comps.length ? Math.round(comps.reduce((a, b) => a + b, 0) / comps.length) : null,
      daily_30d: daily30d,
      weekly_12w: weekly12w,
      heatmap,
      achievements,
      total_7d: gh7 !== null || lc7 !== null ? (gh7 || 0) + (lc7 || 0) : null,
      prev_7d: ghPrev7 !== null || lcPrev7 !== null ? (ghPrev7 || 0) + (lcPrev7 || 0) : null,
    },
    unread_notifications: state.notifications.filter((n) => !n.is_read).length,
    system: {
      database: 'On-Device Live Sync',
      github_oauth_configured: false,
      ai_provider: 'data_engine',
    },
    recent_sync_logs: state.syncLogs.slice(0, 6),
  };
}

function generateMobileReports(state: MobileState): Array<{ category: string; title: string; message: string }> {
  const d = buildDashboard(state);
  const items: Array<{ category: string; title: string; message: string }> = [];
  const ghToday = d.combined.daily_30d[d.combined.daily_30d.length - 1]?.github;
  const lcToday = d.combined.daily_30d[d.combined.daily_30d.length - 1]?.leetcode;
  items.push({
    category: 'daily_report',
    title: 'Daily Coding Progress Report',
    message: `Today: ${ghToday ?? '—'} GitHub contribution(s) | ${lcToday ?? '—'} LeetCode submission(s). Goals: ${state.automation.daily_goal_github} GH / ${state.automation.daily_goal_leetcode} LC.`,
  });
  if (d.github.stale_repos.length) {
    items.push({
      category: 'repo_update',
      title: 'GitHub Project Update Reminder',
      message: `${d.github.stale_repos.length} repo(s) haven't been pushed in 30+ days. Oldest: ${d.github.stale_repos[0].name} (${d.github.stale_repos[0].days_since_push}d).`,
    });
  }
  const now = new Date().toISOString();
  for (const it of items) {
    state.notifications.unshift({
      id: state.nextId++,
      category: it.category,
      title: it.title,
      message: it.message,
      severity: 'info',
      is_read: false,
      created_at: now,
    });
  }
  state.notifications = state.notifications.slice(0, 30);
  state.automation.last_daily_report_at = now;
  saveState(state);
  return items;
}

export const mobileEngine = {
  async getDashboard(): Promise<DashboardData> {
    const state = loadState();
    if (!state.user.github_last_synced_at && !state.user.leetcode_last_synced_at) {
      await Promise.all([syncGitHub(state), syncLeetCode(state)]);
      saveState(state);
    }
    return buildDashboard(state);
  },

  async sync(source: 'all' | 'github' | 'leetcode' = 'all') {
    const state = loadState();
    const results: Record<string, { ok: boolean; status: string; message: string }> = {};
    if (source === 'all' || source === 'github') results.github = await syncGitHub(state);
    if (source === 'all' || source === 'leetcode') results.leetcode = await syncLeetCode(state);
    saveState(state);
    return { ok: true, results, user: state.user };
  },

  async getAccount(): Promise<{ user: AccountUser; system: SystemInfo }> {
    const state = loadState();
    return {
      user: state.user,
      system: {
        database: 'On-Device Live Sync',
        github_oauth_configured: false,
        ai_provider: 'data_engine',
      },
    };
  },

  async connectProfiles(payload: { github_username?: string; leetcode_username?: string; display_name?: string; email?: string }) {
    const state = loadState();
    const sync: Record<string, { ok: boolean; status: string; message: string }> = {};
    if (payload.display_name !== undefined) state.user.display_name = payload.display_name.trim() || null;
    if (payload.email !== undefined) state.user.email = payload.email.trim() || null;
    if (payload.github_username !== undefined) {
      state.user.github_username = payload.github_username.trim().replace(/^@/, '') || null;
      sync.github = await syncGitHub(state);
    }
    if (payload.leetcode_username !== undefined) {
      state.user.leetcode_username = payload.leetcode_username.trim().replace(/^@/, '') || null;
      sync.leetcode = await syncLeetCode(state);
    }
    saveState(state);
    return { ok: true, user: state.user, sync };
  },

  getRepos: () => ({ repos: loadState().repos }),
  getEvents: () => ({ events: loadState().events }),
  getPRs: () => ({ prs: loadState().prs }),
  getGitOps: () => ({ operations: [] }),
  getSyncLogs: () => ({ logs: loadState().syncLogs }),
  getRecommendations: () => {
    const d = buildDashboard(loadState());
    return { status: d.leetcode.status, weak_topics: d.leetcode.weak_topics, problems: getRecommendations(d.leetcode.weak_topics) };
  },
  getAutomation: () => ({ settings: loadState().automation }),
  updateAutomation: (patch: Partial<AutomationConfig>) => {
    const state = loadState();
    state.automation = { ...state.automation, ...patch };
    saveState(state);
    return { ok: true, settings: state.automation };
  },
  runChecks: () => {
    const state = loadState();
    const gen = generateMobileReports(state);
    return { ok: true, generated_count: gen.length, generated: gen };
  },
  getNotifications: () => {
    const state = loadState();
    return { unread_count: state.notifications.filter((n) => !n.is_read).length, notifications: state.notifications };
  },
  markRead: (id: number) => {
    const state = loadState();
    const item = state.notifications.find((n) => n.id === id);
    if (item) item.is_read = true;
    saveState(state);
    return { ok: true };
  },
  markAllRead: () => {
    const state = loadState();
    state.notifications.forEach((n) => (n.is_read = true));
    saveState(state);
    return { ok: true };
  },
  getInsights: () => ({ provider: 'data_engine', insights: loadState().insights }),
  generateInsight: (kind: string, prompt?: string) => {
    const state = loadState();
    const d = buildDashboard(state);
    const recs = getRecommendations(d.leetcode.weak_topics);
    const gh = d.github;
    const lc = d.leetcode;
    const titles: Record<string, string> = {
      analysis: 'Unified Progress Analysis',
      weekly_plan: 'Personalized 7-Day Learning Plan',
      weak_topics: 'Weak DSA Topics & Recommendations',
      repo_advice: 'GitHub Portfolio Audit',
      trend_explanation: 'Performance Trend Explanation',
      chat: 'DevSync AI Response',
    };
    let content = '';
    if (kind === 'weekly_plan') {
      const repo = gh.stale_repos[0]?.name || state.repos[0]?.name || 'your main repo';
      const topic = lc.weak_topics[0]?.tag || 'Sliding Window & Two Pointers';
      content = `- **Mon:** Solve 2 ${topic} problems. Audit \`${repo}\` README.\n- **Tue:** Push 1 focused commit to \`${repo}\`.\n- **Wed:** Solve 2 Binary Search / Hash Table Mediums.\n- **Thu:** Add repo topics & descriptions to unlabelled repos.\n- **Fri:** Practice 1 Graph/Tree + 1 Dynamic Programming problem.\n- **Sat:** Join a LeetCode Contest or open a GitHub PR.\n- **Sun:** Review weekly progress inside DevSync AI.`;
    } else if (kind === 'repo_advice') {
      const noDesc = state.repos.filter((r) => !r.description).map((r) => `\`${r.name}\``);
      const stale = gh.stale_repos.slice(0, 5).map((r) => `\`${r.name}\` (${r.days_since_push}d)`).join(', ');
      content = `### Portfolio Audit (\`@${gh.username}\`)\n- **Public Repos:** \`${gh.public_repos ?? state.repos.length}\` · **Total Stars:** \`${gh.total_stars ?? 0}\`\n- **Missing Descriptions:** ${noDesc.length ? noDesc.join(', ') : 'None!'}\n- **Stale (30d+):** ${stale || 'None!'}`;
    } else {
      const lcLine = lc.available
        ? `- **LeetCode (\`@${lc.username}\`):** \`${lc.total_solved}\` solved (Easy \`${lc.easy_solved}\` · Medium \`${lc.medium_solved}\` · Hard \`${lc.hard_solved}\`).`
        : `- **LeetCode (\`@${lc.username}\`):** Unavailable (${lc.status}).`;
      content = `${prompt ? `> Question: *${prompt}*\n\n` : ''}### Live Profile Snapshot\n- **GitHub (\`@${gh.username}\`):** \`${gh.public_repos ?? 0}\` repos, \`${gh.total_stars ?? 0}\` stars, \`${gh.year_contributions ?? 0}\` contributions (365d), current streak \`${gh.streaks.current ?? 0}d\`.\n${lcLine}\n\n### Top Priorities\n1. Maintain a steady commit every 48 hours on GitHub.\n2. Balance Medium LeetCode problems across weak DSA patterns.\n3. Keep flagship READMEs updated with live demos and topics.`;
    }
    const insight: AIInsightItem = {
      id: state.nextId++,
      kind,
      title: titles[kind] || 'DevSync AI Insight',
      prompt: prompt || null,
      content,
      structured: { recommendations: recs.slice(0, 5) },
      provider: 'data_engine',
      created_at: new Date().toISOString(),
    };
    state.insights.unshift(insight);
    state.insights = state.insights.slice(0, 25);
    saveState(state);
    return { ok: true, insight };
  },
  deleteInsight: (id: number) => {
    const state = loadState();
    state.insights = state.insights.filter((i) => i.id !== id);
    saveState(state);
    return { ok: true };
  },
};
