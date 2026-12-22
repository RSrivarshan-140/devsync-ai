export type NavKey =
  | 'overview'
  | 'github'
  | 'leetcode'
  | 'calendar'
  | 'ai'
  | 'automation'
  | 'account';

export type ConnectionStatus =
  | 'connected'
  | 'oauth_connected'
  | 'not_found'
  | 'rate_limited'
  | 'unavailable'
  | 'error'
  | 'unconfigured';

export interface StreakInfo {
  current: number | null;
  longest: number | null;
  active_days: number | null;
  last_active_date: string | null;
}

export interface LanguageItem {
  name: string;
  count: number;
  percentage: number;
}

export interface StaleRepo {
  name: string;
  full_name: string;
  days_since_push: number;
  pushed_at: string;
  language: string | null;
  html_url: string;
}

export interface DailyPoint {
  date: string;
  label: string;
  github: number | null;
  leetcode: number | null;
  total: number | null;
}

export interface WeeklyPoint {
  week: string;
  start: string;
  end: string;
  github: number | null;
  leetcode: number | null;
  total: number | null;
}

export interface HeatmapPoint {
  date: string;
  github: number | null;
  githubLevel: number;
  leetcode: number | null;
  total: number | null;
  level: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  source: 'github' | 'leetcode';
  badge: string;
}

export interface TopicStat {
  tag: string;
  slug: string;
  level: string;
  solved: number;
}

export interface RecentSubmission {
  title: string;
  titleSlug: string;
  timestamp: string | null;
  statusDisplay: string;
  lang: string;
}

export interface ContestHistoryItem {
  title: string;
  startTime: number | null;
  rating: number;
  ranking: number | null;
  problemsSolved: number | null;
  totalProblems: number | null;
}

export interface LeetCodeTrendPoint {
  date: string;
  timestamp: string;
  total: number | null;
  easy: number | null;
  medium: number | null;
  hard: number | null;
  rating: number | null;
}

export interface SyncLogItem {
  id: number;
  source: string;
  trigger: string;
  status: string;
  message: string;
  duration_ms: number;
  created_at: string;
}

export interface SystemInfo {
  database: string;
  github_oauth_configured: boolean;
  github_redirect_uri?: string;
  ai_provider: string;
}

export interface DashboardData {
  github: {
    status: ConnectionStatus;
    username: string | null;
    name: string | null;
    avatar: string | null;
    bio: string | null;
    location: string | null;
    blog: string | null;
    company: string | null;
    profile_url: string | null;
    followers: number | null;
    following: number | null;
    public_repos: number | null;
    tracked_repos: number;
    total_stars: number | null;
    total_forks: number | null;
    pr_count: number | null;
    open_prs: number | null;
    recent_event_commits: number | null;
    year_contributions: number | null;
    last_7_days: number | null;
    prev_7_days: number | null;
    last_30_days: number | null;
    streaks: StreakInfo;
    languages: LanguageItem[];
    stale_repos: StaleRepo[];
    contributions_source: string | null;
    oauth_connected: boolean;
    rate_limit_remaining: number | null;
    rate_limit_total: number | null;
    rate_limit_reset_at: string | null;
    last_synced_at: string | null;
    error: string | null;
    calendar_available: boolean;
  };
  leetcode: {
    status: ConnectionStatus;
    username: string | null;
    error: string | null;
    source: string | null;
    last_synced_at: string | null;
    available: boolean;
    total_solved: number | null;
    easy_solved: number | null;
    medium_solved: number | null;
    hard_solved: number | null;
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
    weak_topics: TopicStat[];
    last_7_days: number | null;
    prev_7_days: number | null;
    last_30_days: number | null;
    streaks: StreakInfo;
    trend: LeetCodeTrendPoint[];
    calendar_available: boolean;
  };
  combined: {
    streaks: StreakInfo;
    consistency_score: number | null;
    daily_30d: DailyPoint[];
    weekly_12w: WeeklyPoint[];
    heatmap: HeatmapPoint[];
    achievements: Achievement[];
    total_7d: number | null;
    prev_7d: number | null;
  };
  unread_notifications: number;
  system: SystemInfo;
  recent_sync_logs: SyncLogItem[];
}

export interface GitHubRepoItem {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  size_kb: number;
  is_private: boolean;
  is_fork: boolean;
  default_branch: string | null;
  license_name: string | null;
  topics: string[];
  pushed_at: string | null;
  updated_at: string | null;
  created_at: string | null;
}

export interface GitHubEventItem {
  id: number;
  event_type: string;
  repo_name: string;
  summary: string;
  commit_count: number;
  created_at: string;
}

export interface GitHubPRItem {
  id: number;
  pr_number: number;
  repo_full_name: string;
  title: string;
  state: string;
  html_url: string;
  created_at: string;
  closed_at: string | null;
}

export interface GitOpItem {
  id: number;
  action: string;
  repo_name: string;
  status: string;
  details: Record<string, unknown> | null;
  approved_by_user: boolean;
  created_at: string;
}

export interface ProblemRecommendation {
  title: string;
  slug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  topic: string;
  url: string;
  reason: string;
}

export interface AutomationConfig {
  sync_enabled: boolean;
  sync_interval_hours: number;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  weekly_summary_enabled: boolean;
  weekly_summary_day: string;
  inactivity_alert_days: number;
  repo_stale_alert_days: number;
  daily_goal_github: number;
  daily_goal_leetcode: number;
  notify_on_decrease: boolean;
  last_daily_report_at: string | null;
  last_weekly_summary_at: string | null;
}

export interface NotificationItem {
  id: number;
  category: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success' | 'error' | string;
  is_read: boolean;
  created_at: string;
}

export interface AIInsightItem {
  id: number;
  kind: string;
  title: string;
  prompt: string | null;
  content: string;
  structured: { recommendations?: ProblemRecommendation[] } | null;
  provider: string;
  created_at: string;
}

export interface AccountUser {
  id: number;
  display_name: string | null;
  email: string | null;
  github_username: string | null;
  github_name: string | null;
  github_avatar: string | null;
  github_bio: string | null;
  github_location: string | null;
  github_blog: string | null;
  github_company: string | null;
  github_profile_url: string | null;
  github_oauth_connected: boolean;
  github_oauth_scopes: string | null;
  github_status: ConnectionStatus;
  github_error: string | null;
  github_last_synced_at: string | null;
  github_rate_limit_remaining: number | null;
  github_rate_limit_total: number | null;
  github_rate_limit_reset_at: string | null;
  leetcode_username: string | null;
  leetcode_status: ConnectionStatus;
  leetcode_error: string | null;
  leetcode_source: string | null;
  leetcode_last_synced_at: string | null;
}
