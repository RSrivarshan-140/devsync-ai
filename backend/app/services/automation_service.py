from datetime import datetime, timezone
from typing import Any
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import AutomationSetting, Notification, User
from app.services.github_service import sync_github_profile
from app.services.leetcode_service import sync_leetcode_profile
from app.services.metrics_service import build_combined_metrics


scheduler = AsyncIOScheduler()


def ensure_automation_settings(db: Session, user: User) -> AutomationSetting:
    s = db.query(AutomationSetting).filter(AutomationSetting.user_id == user.id).first()
    if not s:
        s = AutomationSetting(user_id=user.id)
        db.add(s)
        db.commit()
        db.refresh(s)
    return s


def _add_notification_if_recent_missing(
    db: Session,
    user_id: int,
    category: str,
    title: str,
    message: str,
    severity: str = "info",
    dedup_hours: int = 18,
    meta_json: dict | None = None,
) -> bool:
    existing = (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.category == category)
        .order_by(Notification.created_at.desc())
        .first()
    )
    if existing and existing.created_at:
        created = existing.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        elapsed_hours = (datetime.now(timezone.utc) - created).total_seconds() / 3600
        if elapsed_hours < dedup_hours:
            return False
    db.add(
        Notification(
            user_id=user_id,
            category=category,
            title=title,
            message=message,
            severity=severity,
            meta_json=meta_json,
        )
    )
    return True


def run_consistency_checks(db: Session, user: User, force_reports: bool = False) -> list[dict[str, Any]]:
    settings = ensure_automation_settings(db, user)
    metrics = build_combined_metrics(db, user)
    created_items: list[dict[str, Any]] = []

    gh = metrics["github"]
    lc = metrics["leetcode"]
    comb = metrics["combined"]

    dedup = 0 if force_reports else 18

    # 1. Daily progress report (strictly genuine activity)
    if settings.daily_reminder_enabled or force_reports:
        today_entry = comb["daily_30d"][-1] if comb["daily_30d"] else None
        gh_today = today_entry["github"] if today_entry else None
        lc_today = today_entry["leetcode"] if today_entry else None
        gh_text = f"{gh_today} GitHub contribution(s)" if gh_today is not None else "GitHub calendar unavailable"
        lc_text = f"{lc_today} LeetCode submission(s)" if lc_today is not None else f"LeetCode unavailable ({lc['status']})"
        msg = (
            f"Today's verified activity: {gh_text} | {lc_text}. "
            f"Goals: {settings.daily_goal_github} GitHub / {settings.daily_goal_leetcode} LeetCode."
        )
        sev = "success" if ((gh_today or 0) >= settings.daily_goal_github and (lc_today or 0) >= settings.daily_goal_leetcode) else "info"
        if _add_notification_if_recent_missing(
            db, user.id, "daily_report", "Daily Coding Progress Report", msg, sev, dedup_hours=dedup
        ):
            settings.last_daily_report_at = datetime.now(timezone.utc)
            created_items.append({"category": "daily_report", "title": "Daily Coding Progress Report", "message": msg})

    # 2. Weekly summary
    if settings.weekly_summary_enabled or force_reports:
        gh_7 = gh["last_7_days"]
        gh_prev = gh["prev_7_days"]
        lc_7 = lc["last_7_days"]
        lc_prev = lc["prev_7_days"]
        parts = []
        if gh_7 is not None:
            delta = gh_7 - (gh_prev or 0)
            sign = "+" if delta >= 0 else ""
            parts.append(f"GitHub: {gh_7} ({sign}{delta} vs prior week)")
        else:
            parts.append("GitHub: unavailable")
        if lc_7 is not None:
            delta = lc_7 - (lc_prev or 0)
            sign = "+" if delta >= 0 else ""
            parts.append(f"LeetCode: {lc_7} ({sign}{delta} vs prior week)")
        else:
            parts.append(f"LeetCode: unavailable ({lc['status']})")
        msg = "Weekly performance summary — " + " · ".join(parts) + "."
        if _add_notification_if_recent_missing(
            db, user.id, "weekly_summary", "Weekly Performance Summary", msg, "info", dedup_hours=0 if force_reports else 144
        ):
            settings.last_weekly_summary_at = datetime.now(timezone.utc)
            created_items.append({"category": "weekly_summary", "title": "Weekly Performance Summary", "message": msg})

    # 3. Activity decrease alert
    if settings.notify_on_decrease and comb["total_7d"] is not None and comb["prev_7d"] is not None:
        if comb["prev_7d"] > 0 and comb["total_7d"] < comb["prev_7d"] * 0.6:
            msg = (
                f"Verified coding activity dropped from {comb['prev_7d']} last week to "
                f"{comb['total_7d']} this week. Consider scheduling a focused 45-minute coding session today."
            )
            if _add_notification_if_recent_missing(
                db, user.id, "inactivity", "Coding Consistency Alert", msg, "warning", dedup_hours=dedup
            ):
                created_items.append({"category": "inactivity", "title": "Coding Consistency Alert", "message": msg})

    # 4. Inactivity streak check
    last_active = comb["streaks"].get("last_active_date")
    if last_active:
        days_idle = (datetime.now(timezone.utc).date() - datetime.fromisoformat(last_active).date()).days
        if days_idle >= settings.inactivity_alert_days:
            msg = (
                f"No verified GitHub or LeetCode activity detected for {days_idle} day(s) "
                f"(last active: {last_active}). Ship a small commit or solve one DSA problem to restart momentum."
            )
            if _add_notification_if_recent_missing(
                db, user.id, "reminder", f"Inactivity Reminder ({days_idle}d)", msg, "warning", dedup_hours=dedup
            ):
                created_items.append({"category": "reminder", "title": f"Inactivity Reminder ({days_idle}d)", "message": msg})

    # 5. Stale GitHub repo update reminder
    stale = [r for r in gh.get("stale_repos", []) if r["days_since_push"] >= settings.repo_stale_alert_days]
    if stale:
        top = stale[0]
        msg = (
            f"{len(stale)} repository(ies) haven't been updated in {settings.repo_stale_alert_days}+ days. "
            f"Oldest: {top['name']} ({top['days_since_push']} days ago). Consider refreshing README or dependencies."
        )
        if _add_notification_if_recent_missing(
            db, user.id, "repo_update", "GitHub Project Update Reminder", msg, "info", dedup_hours=0 if force_reports else 72
        ):
            created_items.append({"category": "repo_update", "title": "GitHub Project Update Reminder", "message": msg})

    # 6. LeetCode connection warning if not found
    if lc["status"] == "not_found" and lc["username"]:
        msg = (
            f"LeetCode handle '{lc['username']}' could not be verified on public LeetCode APIs. "
            "Open Account Settings to double-check your exact profile username."
        )
        if _add_notification_if_recent_missing(
            db, user.id, "sync", "Verify LeetCode Username", msg, "warning", dedup_hours=0 if force_reports else 72
        ):
            created_items.append({"category": "sync", "title": "Verify LeetCode Username", "message": msg})

    db.commit()
    return created_items


async def scheduled_sync_tick() -> None:
    db = SessionLocal()
    try:
        users = db.query(User).all()
        now = datetime.now(timezone.utc)
        for user in users:
            aset = ensure_automation_settings(db, user)
            if not aset.sync_enabled:
                continue
            due = True
            if user.github_last_synced_at:
                last = user.github_last_synced_at
                if last.tzinfo is None:
                    last = last.replace(tzinfo=timezone.utc)
                due = (now - last).total_seconds() >= aset.sync_interval_hours * 3600
            if due:
                if user.github_username:
                    await sync_github_profile(db, user, trigger="scheduled")
                if user.leetcode_username:
                    await sync_leetcode_profile(db, user, trigger="scheduled")
                run_consistency_checks(db, user, force_reports=False)
    except Exception:
        pass
    finally:
        db.close()


def start_scheduler() -> None:
    if not scheduler.running:
        scheduler.add_job(
            scheduled_sync_tick,
            "interval",
            minutes=30,
            id="devsync_periodic_sync",
            replace_existing=True,
        )
        scheduler.start()


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
