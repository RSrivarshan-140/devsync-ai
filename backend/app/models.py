from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    display_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # GitHub Profile
    github_username: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    github_id: Mapped[int | None] = mapped_column(Integer, nullable=True, unique=True)
    github_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    github_avatar: Mapped[str | None] = mapped_column(String(500), nullable=True)
    github_bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    github_location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    github_blog: Mapped[str | None] = mapped_column(String(300), nullable=True)
    github_company: Mapped[str | None] = mapped_column(String(160), nullable=True)
    github_followers: Mapped[int | None] = mapped_column(Integer, nullable=True)
    github_following: Mapped[int | None] = mapped_column(Integer, nullable=True)
    github_public_repos: Mapped[int | None] = mapped_column(Integer, nullable=True)
    github_account_created_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    github_profile_url: Mapped[str | None] = mapped_column(String(300), nullable=True)

    # Encrypted OAuth token (never returned to frontend)
    github_access_token_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    github_oauth_connected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    github_oauth_scopes: Mapped[str | None] = mapped_column(String(300), nullable=True)

    # GitHub sync metadata
    github_status: Mapped[str] = mapped_column(String(40), default="unconfigured", nullable=False)
    github_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    github_last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    github_rate_limit_remaining: Mapped[int | None] = mapped_column(Integer, nullable=True)
    github_rate_limit_total: Mapped[int | None] = mapped_column(Integer, nullable=True)
    github_rate_limit_reset_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    github_contributions_source: Mapped[str | None] = mapped_column(String(80), nullable=True)

    # LeetCode Profile & sync metadata
    leetcode_username: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    leetcode_status: Mapped[str] = mapped_column(String(40), default="unconfigured", nullable=False)
    leetcode_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    leetcode_source: Mapped[str | None] = mapped_column(String(120), nullable=True)
    leetcode_last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    sessions: Mapped[list["UserSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    repos: Mapped[list["GitHubRepo"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    contributions: Mapped[list["GitHubContribution"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    events: Mapped[list["GitHubEvent"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    prs: Mapped[list["GitHubPullRequest"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    leetcode_snapshots: Mapped[list["LeetCodeSnapshot"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    sync_logs: Mapped[list["SyncLog"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    automation_settings: Mapped["AutomationSetting | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    ai_history: Mapped[list["AIInsight"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    git_ops: Mapped[list["GitOperationLog"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class UserSession(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="sessions")


class GitHubRepo(Base):
    __tablename__ = "github_repos"
    __table_args__ = (UniqueConstraint("user_id", "full_name", name="uq_user_repo_full_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    repo_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    full_name: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    html_url: Mapped[str] = mapped_column(String(500), nullable=False)
    homepage: Mapped[str | None] = mapped_column(String(500), nullable=True)
    language: Mapped[str | None] = mapped_column(String(80), nullable=True)
    stargazers_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    forks_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    open_issues_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    size_kb: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_private: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_fork: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_readme: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    default_branch: Mapped[str | None] = mapped_column(String(100), nullable=True)
    license_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    topics: Mapped[list | None] = mapped_column(JSON, nullable=True)
    pushed_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[str | None] = mapped_column(String(64), nullable=True)

    user: Mapped["User"] = relationship(back_populates="repos")


class GitHubContribution(Base):
    __tablename__ = "github_contributions"
    __table_args__ = (UniqueConstraint("user_id", "date", name="uq_user_contrib_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    date: Mapped[str] = mapped_column(String(10), nullable=False, index=True)  # YYYY-MM-DD
    count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user: Mapped["User"] = relationship(back_populates="contributions")


class GitHubEvent(Base):
    __tablename__ = "github_events"
    __table_args__ = (UniqueConstraint("user_id", "event_id", name="uq_user_event_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    event_id: Mapped[str] = mapped_column(String(80), nullable=False)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    repo_name: Mapped[str] = mapped_column(String(300), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    commit_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    user: Mapped["User"] = relationship(back_populates="events")


class GitHubPullRequest(Base):
    __tablename__ = "github_prs"
    __table_args__ = (UniqueConstraint("user_id", "html_url", name="uq_user_pr_url"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    pr_number: Mapped[int] = mapped_column(Integer, nullable=False)
    repo_full_name: Mapped[str] = mapped_column(String(300), nullable=False)
    title: Mapped[str] = mapped_column(String(400), nullable=False)
    state: Mapped[str] = mapped_column(String(40), nullable=False)
    html_url: Mapped[str] = mapped_column(String(500), nullable=False)
    created_at: Mapped[str] = mapped_column(String(64), nullable=False)
    closed_at: Mapped[str | None] = mapped_column(String(64), nullable=True)

    user: Mapped["User"] = relationship(back_populates="prs")


class LeetCodeSnapshot(Base):
    __tablename__ = "leetcode_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    username: Mapped[str] = mapped_column(String(100), nullable=False)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    total_solved: Mapped[int | None] = mapped_column(Integer, nullable=True)
    easy_solved: Mapped[int | None] = mapped_column(Integer, nullable=True)
    medium_solved: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hard_solved: Mapped[int | None] = mapped_column(Integer, nullable=True)

    total_questions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_easy: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_medium: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_hard: Mapped[int | None] = mapped_column(Integer, nullable=True)

    ranking: Mapped[int | None] = mapped_column(Integer, nullable=True)
    contribution_point: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reputation: Mapped[int | None] = mapped_column(Integer, nullable=True)
    acceptance_rate: Mapped[float | None] = mapped_column(Float, nullable=True)

    contest_rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    contest_global_ranking: Mapped[int | None] = mapped_column(Integer, nullable=True)
    contest_total_participants: Mapped[int | None] = mapped_column(Integer, nullable=True)
    contests_attended: Mapped[int | None] = mapped_column(Integer, nullable=True)
    contest_top_percentage: Mapped[float | None] = mapped_column(Float, nullable=True)
    contest_history: Mapped[list | None] = mapped_column(JSON, nullable=True)

    submission_calendar: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    recent_submissions: Mapped[list | None] = mapped_column(JSON, nullable=True)
    topic_stats: Mapped[list | None] = mapped_column(JSON, nullable=True)
    data_source: Mapped[str | None] = mapped_column(String(120), nullable=True)

    user: Mapped["User"] = relationship(back_populates="leetcode_snapshots")


class SyncLog(Base):
    __tablename__ = "sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    source: Mapped[str] = mapped_column(String(30), nullable=False)  # github | leetcode | all
    trigger: Mapped[str] = mapped_column(String(30), nullable=False)  # manual | scheduled | oauth | startup
    status: Mapped[str] = mapped_column(String(30), nullable=False)  # success | partial | error | not_found | rate_limited
    message: Mapped[str] = mapped_column(Text, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user: Mapped["User"] = relationship(back_populates="sync_logs")


class AutomationSetting(Base):
    __tablename__ = "automation_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    sync_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sync_interval_hours: Mapped[int] = mapped_column(Integer, default=6, nullable=False)
    daily_reminder_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    daily_reminder_time: Mapped[str] = mapped_column(String(10), default="20:00", nullable=False)
    weekly_summary_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    weekly_summary_day: Mapped[str] = mapped_column(String(16), default="sunday", nullable=False)
    inactivity_alert_days: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    repo_stale_alert_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    daily_goal_github: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    daily_goal_leetcode: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    notify_on_decrease: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_daily_report_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_weekly_summary_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="automation_settings")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False)  # reminder | daily_report | weekly_summary | inactivity | repo_update | sync | achievement
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    severity: Mapped[str] = mapped_column(String(20), default="info", nullable=False)  # info | warning | success | error
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    meta_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user: Mapped["User"] = relationship(back_populates="notifications")


class AIInsight(Base):
    __tablename__ = "ai_insights_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    structured_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    user: Mapped["User"] = relationship(back_populates="ai_history")


class GitOperationLog(Base):
    __tablename__ = "git_operation_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    repo_name: Mapped[str] = mapped_column(String(300), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    details_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    approved_by_user: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="git_ops")
