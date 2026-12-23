import asyncio
import mimetypes
import os
from contextlib import asynccontextmanager

mimetypes.add_type("application/manifest+json", ".webmanifest")
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal, get_db, init_db
from app.models import (
    AIInsight,
    AutomationSetting,
    GitHubEvent,
    GitHubPullRequest,
    GitHubRepo,
    GitOperationLog,
    Notification,
    SyncLog,
    User,
    UserSession,
)
from app.schemas import (
    AIAskRequest,
    AutomationSettingsUpdate,
    CommitFileRequest,
    ConnectProfilesRequest,
    CreateRepoRequest,
    UpdateRepoRequest,
)
from app.security import (
    encrypt_secret,
    generate_session_token,
    hash_session_token,
    sign_oauth_state,
    verify_oauth_state,
)
from app.services.ai_service import generate_ai_insight, get_recommended_problems
from app.services.automation_service import (
    ensure_automation_settings,
    run_consistency_checks,
    start_scheduler,
    stop_scheduler,
)
from app.services.github_service import (
    commit_file_to_repo,
    create_github_repository,
    sync_github_profile,
    update_github_repository,
)
from app.services.leetcode_service import sync_leetcode_profile
from app.services.metrics_service import build_combined_metrics


def _get_or_create_default_user(db: Session) -> User:
    user = db.query(User).order_by(User.id.asc()).first()
    if user:
        ensure_automation_settings(db, user)
        return user
    user = User(
        display_name="Developer",
        github_username=settings.DEFAULT_GITHUB_USERNAME or None,
        leetcode_username=settings.DEFAULT_LEETCODE_USERNAME or None,
        github_status="unconfigured",
        leetcode_status="unconfigured",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    ensure_automation_settings(db, user)
    return user


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    _ensure_db_initialized()
    raw = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if raw:
        th = hash_session_token(raw)
        now = datetime.now(timezone.utc)
        sess = db.query(UserSession).filter(UserSession.token_hash == th).first()
        if sess:
            exp = sess.expires_at if sess.expires_at.tzinfo else sess.expires_at.replace(tzinfo=timezone.utc)
            if exp > now:
                user = db.query(User).filter(User.id == sess.user_id).first()
                if user:
                    return user
    return _get_or_create_default_user(db)


def _create_session_cookie(db: Session, user: User, response: Response) -> None:
    raw = generate_session_token()
    th = hash_session_token(raw)
    expires = datetime.now(timezone.utc) + timedelta(seconds=settings.SESSION_MAX_AGE_SECONDS)
    db.add(UserSession(user_id=user.id, token_hash=th, expires_at=expires))
    db.commit()
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=raw,
        httponly=True,
        samesite="lax",
        secure=settings.IS_PRODUCTION,
        max_age=settings.SESSION_MAX_AGE_SECONDS,
        path="/",
    )


async def _initial_bootstrap_sync() -> None:
    await asyncio.sleep(0.5)
    db = SessionLocal()
    try:
        user = _get_or_create_default_user(db)
        synced = False
        if user.github_username and not user.github_last_synced_at:
            await sync_github_profile(db, user, trigger="startup")
            synced = True
        if user.leetcode_username and not user.leetcode_last_synced_at:
            await sync_leetcode_profile(db, user, trigger="startup")
            synced = True
        if synced:
            run_consistency_checks(db, user, force_reports=True)
    except Exception:
        pass
    finally:
        db.close()


_IS_VERCEL = bool(os.getenv("VERCEL"))
_DB_INITIALIZED = False


def _ensure_db_initialized() -> None:
    global _DB_INITIALIZED
    if not _DB_INITIALIZED:
        init_db()
        _DB_INITIALIZED = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _ensure_db_initialized()
    db = SessionLocal()
    try:
        _get_or_create_default_user(db)
    finally:
        db.close()
    if not _IS_VERCEL:
        start_scheduler()
        asyncio.create_task(_initial_bootstrap_sync())
    yield
    if not _IS_VERCEL:
        stop_scheduler()


app = FastAPI(
    title="DevSync AI API",
    version="1.0.0",
    description="Unified GitHub & LeetCode Developer Activity Manager using real public & OAuth APIs.",
    lifespan=lifespan,
)

origins = list(
    {
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _serialize_user(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "display_name": user.display_name,
        "email": user.email,
        "github_username": user.github_username,
        "github_name": user.github_name,
        "github_avatar": user.github_avatar,
        "github_bio": user.github_bio,
        "github_location": user.github_location,
        "github_blog": user.github_blog,
        "github_company": user.github_company,
        "github_profile_url": user.github_profile_url,
        "github_oauth_connected": user.github_oauth_connected,
        "github_oauth_scopes": user.github_oauth_scopes,
        "github_status": user.github_status,
        "github_error": user.github_error,
        "github_last_synced_at": user.github_last_synced_at.isoformat() if user.github_last_synced_at else None,
        "github_rate_limit_remaining": user.github_rate_limit_remaining,
        "github_rate_limit_total": user.github_rate_limit_total,
        "github_rate_limit_reset_at": user.github_rate_limit_reset_at,
        "leetcode_username": user.leetcode_username,
        "leetcode_status": user.leetcode_status,
        "leetcode_error": user.leetcode_error,
        "leetcode_source": user.leetcode_source,
        "leetcode_last_synced_at": user.leetcode_last_synced_at.isoformat() if user.leetcode_last_synced_at else None,
    }


def _serialize_automation(s: AutomationSetting) -> dict[str, Any]:
    return {
        "sync_enabled": s.sync_enabled,
        "sync_interval_hours": s.sync_interval_hours,
        "daily_reminder_enabled": s.daily_reminder_enabled,
        "daily_reminder_time": s.daily_reminder_time,
        "weekly_summary_enabled": s.weekly_summary_enabled,
        "weekly_summary_day": s.weekly_summary_day,
        "inactivity_alert_days": s.inactivity_alert_days,
        "repo_stale_alert_days": s.repo_stale_alert_days,
        "daily_goal_github": s.daily_goal_github,
        "daily_goal_leetcode": s.daily_goal_leetcode,
        "notify_on_decrease": s.notify_on_decrease,
        "last_daily_report_at": s.last_daily_report_at.isoformat() if s.last_daily_report_at else None,
        "last_weekly_summary_at": s.last_weekly_summary_at.isoformat() if s.last_weekly_summary_at else None,
    }


# ---------------- Health & System ----------------

@app.get("/api/health")
def health():
    return {
        "ok": True,
        "service": "DevSync AI",
        "version": "1.0.0",
        "database": settings.database_engine_label,
        "github_oauth_configured": settings.github_oauth_configured,
        "ai_provider": settings.ai_provider_name,
        "environment": settings.ENVIRONMENT,
    }


# ---------------- GitHub OAuth & Session ----------------

@app.get("/api/auth/github/login")
def github_oauth_login(user: User = Depends(get_current_user)):
    if not settings.github_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail=(
                "GitHub OAuth is not configured on this server yet. "
                "Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in backend/.env to enable OAuth login "
                "and repository write operations."
            ),
        )
    state = sign_oauth_state({"uid": user.id})
    params = {
        "client_id": settings.GITHUB_CLIENT_ID,
        "redirect_uri": settings.GITHUB_REDIRECT_URI,
        "scope": "read:user user:email repo",
        "state": state,
        "allow_signup": "false",
    }
    return RedirectResponse(url=f"https://github.com/login/oauth/authorize?{urlencode(params)}")


@app.get("/api/auth/github/callback")
async def github_oauth_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    if error:
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=denied&reason={error}")
    if not code or not state:
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=error&reason=missing_params")

    verified = verify_oauth_state(state)
    if not verified:
        return RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=error&reason=invalid_state")

    async with httpx.AsyncClient(timeout=15.0) as client:
        tok_resp = await client.post(
            "https://github.com/login/oauth/access_token",
            headers={"Accept": "application/json"},
            data={
                "client_id": settings.GITHUB_CLIENT_ID,
                "client_secret": settings.GITHUB_CLIENT_SECRET,
                "code": code,
                "redirect_uri": settings.GITHUB_REDIRECT_URI,
            },
        )
        tok_data = tok_resp.json()
        access_token = tok_data.get("access_token")
        if not access_token:
            return RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=error&reason=token_exchange_failed")

        gh_user_resp = await client.get(
            "https://api.github.com/user",
            headers={"Authorization": f"Bearer {access_token}", "Accept": "application/vnd.github+json"},
        )
        if gh_user_resp.status_code != 200:
            return RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=error&reason=profile_fetch_failed")
        gh_user = gh_user_resp.json()

    user = db.query(User).filter(User.id == verified.get("uid")).first() or _get_or_create_default_user(db)
    user.github_username = gh_user.get("login", user.github_username)
    user.github_id = gh_user.get("id")
    user.github_name = gh_user.get("name") or user.github_name
    user.github_avatar = gh_user.get("avatar_url") or user.github_avatar
    user.github_access_token_encrypted = encrypt_secret(access_token)
    user.github_oauth_connected = True
    user.github_oauth_scopes = tok_data.get("scope", "")
    user.github_status = "oauth_connected"
    db.commit()

    await sync_github_profile(db, user, trigger="oauth")

    redirect = RedirectResponse(url=f"{settings.FRONTEND_URL}/?oauth=success")
    _create_session_cookie(db, user, redirect)
    return redirect


@app.post("/api/auth/github/disconnect")
def github_oauth_disconnect(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.github_access_token_encrypted = None
    user.github_oauth_connected = False
    user.github_oauth_scopes = None
    user.github_status = "connected" if user.github_last_synced_at else "unconfigured"
    db.commit()
    return {"ok": True, "message": "GitHub OAuth token revoked and removed from server storage."}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    raw = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if raw:
        th = hash_session_token(raw)
        db.query(UserSession).filter(UserSession.token_hash == th).delete()
        db.commit()
    response.delete_cookie(settings.SESSION_COOKIE_NAME, path="/")
    return {"ok": True, "message": "Signed out."}


# ---------------- Account & Profile Connection ----------------

@app.get("/api/account")
def get_account(user: User = Depends(get_current_user)):
    return {
        "user": _serialize_user(user),
        "system": {
            "database": settings.database_engine_label,
            "github_oauth_configured": settings.github_oauth_configured,
            "github_redirect_uri": settings.GITHUB_REDIRECT_URI,
            "ai_provider": settings.ai_provider_name,
        },
    }


@app.post("/api/account/connect")
async def connect_profiles(
    body: ConnectProfilesRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results: dict[str, Any] = {}
    if body.display_name is not None:
        user.display_name = body.display_name.strip() or None
    if body.email is not None:
        user.email = body.email.strip() or None

    gh_changed = False
    lc_changed = False

    if body.github_username is not None:
        cleaned = body.github_username.strip().lstrip("@")
        if cleaned != (user.github_username or ""):
            user.github_username = cleaned or None
            gh_changed = True
            if not cleaned:
                user.github_status = "unconfigured"
                user.github_error = None
                user.github_oauth_connected = False
                user.github_access_token_encrypted = None

    if body.leetcode_username is not None:
        cleaned = body.leetcode_username.strip().lstrip("@")
        if cleaned != (user.leetcode_username or ""):
            user.leetcode_username = cleaned or None
            lc_changed = True
            if not cleaned:
                user.leetcode_status = "unconfigured"
                user.leetcode_error = None

    db.commit()

    if gh_changed and user.github_username:
        results["github"] = await sync_github_profile(db, user, trigger="manual")
    if lc_changed and user.leetcode_username:
        results["leetcode"] = await sync_leetcode_profile(db, user, trigger="manual", force=True)

    run_consistency_checks(db, user, force_reports=False)
    return {
        "ok": True,
        "user": _serialize_user(user),
        "sync": results,
    }


# ---------------- Dashboard ----------------

@app.get("/api/dashboard")
async def get_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if _IS_VERCEL and (
        (user.github_username and not user.github_last_synced_at)
        or (user.leetcode_username and not user.leetcode_last_synced_at)
    ):
        try:
            if user.github_username and not user.github_last_synced_at:
                await sync_github_profile(db, user, trigger="startup")
            if user.leetcode_username and not user.leetcode_last_synced_at:
                await sync_leetcode_profile(db, user, trigger="startup")
            run_consistency_checks(db, user, force_reports=True)
        except Exception:
            pass
    metrics = build_combined_metrics(db, user)
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .count()
    )
    recent_logs = (
        db.query(SyncLog)
        .filter(SyncLog.user_id == user.id)
        .order_by(SyncLog.created_at.desc())
        .limit(6)
        .all()
    )
    return {
        **metrics,
        "unread_notifications": unread_count,
        "system": {
            "database": settings.database_engine_label,
            "github_oauth_configured": settings.github_oauth_configured,
            "ai_provider": settings.ai_provider_name,
        },
        "recent_sync_logs": [
            {
                "id": l.id,
                "source": l.source,
                "trigger": l.trigger,
                "status": l.status,
                "message": l.message,
                "duration_ms": l.duration_ms,
                "created_at": l.created_at.isoformat(),
            }
            for l in recent_logs
        ],
    }


# ---------------- Synchronization ----------------

@app.post("/api/sync")
async def trigger_sync(
    source: str = Query(default="all", pattern="^(all|github|leetcode)$"),
    force: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results: dict[str, Any] = {}
    if source in ("all", "github") and user.github_username:
        results["github"] = await sync_github_profile(db, user, trigger="manual")
    if source in ("all", "leetcode") and user.leetcode_username:
        results["leetcode"] = await sync_leetcode_profile(db, user, trigger="manual", force=force)
    run_consistency_checks(db, user, force_reports=False)
    return {"ok": True, "results": results, "user": _serialize_user(user)}


@app.get("/api/sync/logs")
def get_sync_logs(
    limit: int = Query(default=30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(SyncLog)
        .filter(SyncLog.user_id == user.id)
        .order_by(SyncLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "logs": [
            {
                "id": l.id,
                "source": l.source,
                "trigger": l.trigger,
                "status": l.status,
                "message": l.message,
                "duration_ms": l.duration_ms,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ]
    }


# ---------------- GitHub Analytics & Explicit-Approval Git Ops ----------------

@app.get("/api/github/repos")
def get_github_repos(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    repos = (
        db.query(GitHubRepo)
        .filter(GitHubRepo.user_id == user.id)
        .order_by(GitHubRepo.pushed_at.desc())
        .all()
    )
    return {
        "repos": [
            {
                "id": r.id,
                "name": r.name,
                "full_name": r.full_name,
                "description": r.description,
                "html_url": r.html_url,
                "homepage": r.homepage,
                "language": r.language,
                "stargazers_count": r.stargazers_count,
                "forks_count": r.forks_count,
                "open_issues_count": r.open_issues_count,
                "size_kb": r.size_kb,
                "is_private": r.is_private,
                "is_fork": r.is_fork,
                "default_branch": r.default_branch,
                "license_name": r.license_name,
                "topics": r.topics or [],
                "pushed_at": r.pushed_at,
                "updated_at": r.updated_at,
                "created_at": r.created_at,
            }
            for r in repos
        ]
    }


@app.get("/api/github/events")
def get_github_events(
    limit: int = Query(default=40, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    events = (
        db.query(GitHubEvent)
        .filter(GitHubEvent.user_id == user.id)
        .order_by(GitHubEvent.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "events": [
            {
                "id": e.id,
                "event_type": e.event_type,
                "repo_name": e.repo_name,
                "summary": e.summary,
                "commit_count": e.commit_count,
                "created_at": e.created_at,
            }
            for e in events
        ]
    }


@app.get("/api/github/prs")
def get_github_prs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prs = (
        db.query(GitHubPullRequest)
        .filter(GitHubPullRequest.user_id == user.id)
        .order_by(GitHubPullRequest.created_at.desc())
        .all()
    )
    return {
        "prs": [
            {
                "id": p.id,
                "pr_number": p.pr_number,
                "repo_full_name": p.repo_full_name,
                "title": p.title,
                "state": p.state,
                "html_url": p.html_url,
                "created_at": p.created_at,
                "closed_at": p.closed_at,
            }
            for p in prs
        ]
    }


@app.get("/api/github/git-ops")
def get_git_ops(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ops = (
        db.query(GitOperationLog)
        .filter(GitOperationLog.user_id == user.id)
        .order_by(GitOperationLog.created_at.desc())
        .limit(30)
        .all()
    )
    return {
        "operations": [
            {
                "id": o.id,
                "action": o.action,
                "repo_name": o.repo_name,
                "status": o.status,
                "details": o.details_json,
                "approved_by_user": o.approved_by_user,
                "created_at": o.created_at.isoformat(),
            }
            for o in ops
        ]
    }


@app.post("/api/github/repos")
async def create_repo_endpoint(
    body: CreateRepoRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not body.confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit user approval (confirmed: true) is required before creating a repository.",
        )
    res = await create_github_repository(
        db, user, body.name, body.description or "", body.private, body.auto_init
    )
    if not res["ok"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@app.patch("/api/github/repos/{repo_name}")
async def update_repo_endpoint(
    repo_name: str,
    body: UpdateRepoRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not body.confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit user approval (confirmed: true) is required before updating a repository.",
        )
    res = await update_github_repository(
        db,
        user,
        repo_name,
        description=body.description,
        homepage=body.homepage,
        topics=body.topics,
        private=body.private,
    )
    if not res["ok"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@app.put("/api/github/repos/{repo_name}/file")
async def commit_file_endpoint(
    repo_name: str,
    body: CommitFileRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not body.confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit user approval (confirmed: true) is required before committing changes to GitHub.",
        )
    res = await commit_file_to_repo(
        db, user, repo_name, body.path, body.content, body.commit_message, body.branch
    )
    if not res["ok"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


# ---------------- LeetCode Analytics ----------------

@app.get("/api/leetcode/recommendations")
def get_lc_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    metrics = build_combined_metrics(db, user)
    weak = metrics["leetcode"].get("weak_topics") or []
    return {
        "status": metrics["leetcode"]["status"],
        "weak_topics": weak,
        "problems": get_recommended_problems(weak),
    }


# ---------------- Automation & Notifications ----------------

@app.get("/api/automation")
def get_automation(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = ensure_automation_settings(db, user)
    return {"settings": _serialize_automation(s)}


@app.patch("/api/automation")
def update_automation(
    body: AutomationSettingsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = ensure_automation_settings(db, user)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(s, field, value)
    db.commit()
    db.refresh(s)
    return {"ok": True, "settings": _serialize_automation(s)}


@app.post("/api/automation/run-checks")
def run_checks_now(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    created = run_consistency_checks(db, user, force_reports=True)
    return {
        "ok": True,
        "generated_count": len(created),
        "generated": created,
    }


@app.get("/api/notifications")
def list_notifications(
    limit: int = Query(default=40, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )
    unread = sum(1 for n in items if not n.is_read)
    return {
        "unread_count": unread,
        "notifications": [
            {
                "id": n.id,
                "category": n.category,
                "title": n.title,
                "message": n.message,
                "severity": n.severity,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ],
    }


@app.post("/api/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"ok": True}


@app.post("/api/notifications/read-all")
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False)).update(
        {"is_read": True}
    )
    db.commit()
    return {"ok": True}


# ---------------- AI Insights ----------------

@app.get("/api/ai/insights")
def list_ai_insights(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(AIInsight)
        .filter(AIInsight.user_id == user.id)
        .order_by(AIInsight.created_at.desc())
        .limit(30)
        .all()
    )
    return {
        "provider": settings.ai_provider_name,
        "insights": [
            {
                "id": i.id,
                "kind": i.kind,
                "title": i.title,
                "prompt": i.prompt,
                "content": i.content,
                "structured": i.structured_json,
                "provider": i.provider,
                "created_at": i.created_at.isoformat(),
            }
            for i in items
        ],
    }


@app.post("/api/ai/generate")
async def create_ai_insight(
    body: AIAskRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    allowed = {"analysis", "weekly_plan", "weak_topics", "repo_advice", "trend_explanation", "chat"}
    kind = body.kind if body.kind in allowed else "chat"
    item = await generate_ai_insight(db, user, kind=kind, prompt=body.prompt)
    return {
        "ok": True,
        "insight": {
            "id": item.id,
            "kind": item.kind,
            "title": item.title,
            "prompt": item.prompt,
            "content": item.content,
            "structured": item.structured_json,
            "provider": item.provider,
            "created_at": item.created_at.isoformat(),
        },
    }


@app.delete("/api/ai/insights/{insight_id}")
def delete_ai_insight(
    insight_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    item = db.query(AIInsight).filter(AIInsight.id == insight_id, AIInsight.user_id == user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Insight not found.")
    db.delete(item)
    db.commit()
    return {"ok": True}


# ---------------- Optional Static SPA Serving (Single-Service Production) ----------------

_DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if _DIST_DIR.exists():
    assets_dir = _DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            return JSONResponse({"detail": "Not found"}, status_code=404)
        candidate = _DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_DIST_DIR / "index.html")
