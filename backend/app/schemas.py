from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ConnectProfilesRequest(BaseModel):
    github_username: str | None = Field(default=None, max_length=100)
    leetcode_username: str | None = Field(default=None, max_length=100)
    display_name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=255)


class AutomationSettingsUpdate(BaseModel):
    sync_enabled: bool | None = None
    sync_interval_hours: int | None = Field(default=None, ge=1, le=72)
    daily_reminder_enabled: bool | None = None
    daily_reminder_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    weekly_summary_enabled: bool | None = None
    weekly_summary_day: str | None = None
    inactivity_alert_days: int | None = Field(default=None, ge=1, le=60)
    repo_stale_alert_days: int | None = Field(default=None, ge=7, le=365)
    daily_goal_github: int | None = Field(default=None, ge=1, le=50)
    daily_goal_leetcode: int | None = Field(default=None, ge=1, le=30)
    notify_on_decrease: bool | None = None


class CreateRepoRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: str | None = Field(default="", max_length=500)
    private: bool = False
    auto_init: bool = True
    confirmed: bool = False


class UpdateRepoRequest(BaseModel):
    description: str | None = Field(default=None, max_length=500)
    homepage: str | None = Field(default=None, max_length=300)
    topics: list[str] | None = None
    private: bool | None = None
    confirmed: bool = False


class CommitFileRequest(BaseModel):
    path: str = Field(..., min_length=1, max_length=250)
    content: str = Field(..., max_length=200_000)
    commit_message: str = Field(..., min_length=1, max_length=200)
    branch: str = Field(default="main", max_length=100)
    confirmed: bool = False


class AIAskRequest(BaseModel):
    kind: str = Field(default="chat")  # analysis | weekly_plan | weak_topics | repo_advice | trend_explanation | chat
    prompt: str | None = Field(default=None, max_length=2000)


class APIStatusResponse(BaseModel):
    ok: bool
    message: str
    data: dict[str, Any] | None = None
    timestamp: datetime | None = None
