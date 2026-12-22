from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any
from sqlalchemy.orm import Session

from app.models import (
    GitHubContribution,
    GitHubEvent,
    GitHubPullRequest,
    GitHubRepo,
    LeetCodeSnapshot,
    User,
)


def _compute_streaks(day_counts: dict[str, int], today: date | None = None) -> dict[str, Any]:
    if not day_counts:
        return {"current": None, "longest": None, "active_days": 0, "last_active_date": None}

    today = today or datetime.now(timezone.utc).date()
    active_dates = sorted(
        [date.fromisoformat(d) for d, c in day_counts.items() if c and c > 0]
    )
    if not active_dates:
        return {"current": 0, "longest": 0, "active_days": 0, "last_active_date": None}

    # Longest streak
    longest = 1
    run = 1
    for i in range(1, len(active_dates)):
        if (active_dates[i] - active_dates[i - 1]).days == 1:
            run += 1
            if run > longest:
                longest = run
        else:
            run = 1

    # Current streak (must touch today or yesterday)
    active_set = set(active_dates)
    cursor = today if today in active_set else (today - timedelta(days=1) if (today - timedelta(days=1)) in active_set else None)
    current = 0
    if cursor is not None:
        while cursor in active_set:
            current += 1
            cursor -= timedelta(days=1)

    return {
        "current": current,
        "longest": longest,
        "active_days": len(active_dates),
        "last_active_date": active_dates[-1].isoformat(),
    }


def get_latest_leetcode_snapshot(db: Session, user: User) -> LeetCodeSnapshot | None:
    if not user.leetcode_username:
        return None
    return (
        db.query(LeetCodeSnapshot)
        .filter(
            LeetCodeSnapshot.user_id == user.id,
            LeetCodeSnapshot.username == user.leetcode_username,
        )
        .order_by(LeetCodeSnapshot.captured_at.desc())
        .first()
    )


def build_combined_metrics(db: Session, user: User) -> dict[str, Any]:
    today = datetime.now(timezone.utc).date()
    contribs = (
        db.query(GitHubContribution)
        .filter(GitHubContribution.user_id == user.id)
        .order_by(GitHubContribution.date.asc())
        .all()
    )
    repos = db.query(GitHubRepo).filter(GitHubRepo.user_id == user.id).all()
    events = (
        db.query(GitHubEvent)
        .filter(GitHubEvent.user_id == user.id)
        .order_by(GitHubEvent.created_at.desc())
        .all()
    )
    prs = db.query(GitHubPullRequest).filter(GitHubPullRequest.user_id == user.id).all()
    lc_snap = get_latest_leetcode_snapshot(db, user)

    gh_has_calendar = len(contribs) > 0
    gh_day_map: dict[str, int] = {c.date: c.count for c in contribs}
    gh_level_map: dict[str, int] = {c.date: c.level for c in contribs}
    gh_streaks = _compute_streaks(gh_day_map, today) if gh_has_calendar else {
        "current": None,
        "longest": None,
        "active_days": None,
        "last_active_date": None,
    }

    lc_has_calendar = bool(lc_snap and lc_snap.submission_calendar)
    lc_day_map: dict[str, int] = (lc_snap.submission_calendar or {}) if lc_snap else {}
    lc_streaks = _compute_streaks(lc_day_map, today) if lc_has_calendar else {
        "current": None,
        "longest": None,
        "active_days": None,
        "last_active_date": None,
    }

    # Combined daily activity map (only when at least one source provides a calendar)
    combined_map: dict[str, int] = {}
    if gh_has_calendar or lc_has_calendar:
        all_dates = set(gh_day_map.keys()) | set(lc_day_map.keys())
        for d in all_dates:
            combined_map[d] = gh_day_map.get(d, 0) + lc_day_map.get(d, 0)
    combined_streaks = _compute_streaks(combined_map, today) if combined_map else {
        "current": None,
        "longest": None,
        "active_days": None,
        "last_active_date": None,
    }

    # Daily series (last 30 days)
    daily_30d: list[dict[str, Any]] = []
    for i in range(29, -1, -1):
        d = today - timedelta(days=i)
        ds = d.isoformat()
        gh_val = gh_day_map.get(ds, 0) if gh_has_calendar else None
        lc_val = lc_day_map.get(ds, 0) if lc_has_calendar else None
        total = (gh_val or 0) + (lc_val or 0) if (gh_val is not None or lc_val is not None) else None
        daily_30d.append(
            {
                "date": ds,
                "label": d.strftime("%b %d"),
                "github": gh_val,
                "leetcode": lc_val,
                "total": total,
            }
        )

    # Weekly buckets (last 12 weeks)
    weekly_12w: list[dict[str, Any]] = []
    for w in range(11, -1, -1):
        end_d = today - timedelta(days=w * 7)
        start_d = end_d - timedelta(days=6)
        gh_sum = 0
        lc_sum = 0
        for offset in range(7):
            ds = (start_d + timedelta(days=offset)).isoformat()
            if gh_has_calendar:
                gh_sum += gh_day_map.get(ds, 0)
            if lc_has_calendar:
                lc_sum += lc_day_map.get(ds, 0)
        weekly_12w.append(
            {
                "week": start_d.strftime("%b %d"),
                "start": start_d.isoformat(),
                "end": end_d.isoformat(),
                "github": gh_sum if gh_has_calendar else None,
                "leetcode": lc_sum if lc_has_calendar else None,
                "total": (gh_sum if gh_has_calendar else 0) + (lc_sum if lc_has_calendar else 0)
                if (gh_has_calendar or lc_has_calendar)
                else None,
            }
        )

    # Recent 7d vs previous 7d
    gh_last_7 = sum(gh_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(7)) if gh_has_calendar else None
    gh_prev_7 = sum(gh_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(7, 14)) if gh_has_calendar else None
    gh_last_30 = sum(gh_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(30)) if gh_has_calendar else None
    gh_year_total = sum(gh_day_map.values()) if gh_has_calendar else None

    lc_last_7 = sum(lc_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(7)) if lc_has_calendar else None
    lc_prev_7 = sum(lc_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(7, 14)) if lc_has_calendar else None
    lc_last_30 = sum(lc_day_map.get((today - timedelta(days=i)).isoformat(), 0) for i in range(30)) if lc_has_calendar else None

    # Language breakdown from real repos
    lang_counter = Counter(r.language for r in repos if r.language)
    languages = [
        {"name": lang, "count": cnt, "percentage": round((cnt / max(sum(lang_counter.values()), 1)) * 100, 1)}
        for lang, cnt in lang_counter.most_common(10)
    ]

    total_stars = sum(r.stargazers_count for r in repos)
    total_forks = sum(r.forks_count for r in repos)
    push_events_commits = sum(e.commit_count for e in events if e.event_type == "PushEvent")

    # Calendar heatmap (last 365 days)
    heatmap: list[dict[str, Any]] = []
    for i in range(364, -1, -1):
        d = today - timedelta(days=i)
        ds = d.isoformat()
        gh_c = gh_day_map.get(ds, 0) if gh_has_calendar else None
        lc_c = lc_day_map.get(ds, 0) if lc_has_calendar else None
        total_c = (gh_c or 0) + (lc_c or 0)
        lvl = 0
        if total_c >= 8:
            lvl = 4
        elif total_c >= 5:
            lvl = 3
        elif total_c >= 2:
            lvl = 2
        elif total_c >= 1:
            lvl = 1
        heatmap.append(
            {
                "date": ds,
                "github": gh_c,
                "githubLevel": gh_level_map.get(ds, 0) if gh_has_calendar else 0,
                "leetcode": lc_c,
                "total": total_c if (gh_has_calendar or lc_has_calendar) else None,
                "level": lvl,
            }
        )

    # Real achievements derived STRICTLY from verified data
    achievements: list[dict[str, Any]] = []
    if repos:
        top_star = max(repos, key=lambda r: r.stargazers_count)
        if top_star.stargazers_count >= 10:
            achievements.append(
                {
                    "id": "popular_repo",
                    "title": f"{top_star.stargazers_count}★ on {top_star.name}",
                    "description": f"Your repository {top_star.full_name} reached {top_star.stargazers_count} stars.",
                    "source": "github",
                    "badge": "Star Milestone",
                }
            )
        if len(lang_counter) >= 2:
            achievements.append(
                {
                    "id": "polyglot",
                    "title": f"{len(lang_counter)} Active Languages",
                    "description": f"Repositories span {', '.join(list(lang_counter.keys())[:4])}.",
                    "source": "github",
                    "badge": "Polyglot",
                }
            )
        if len(repos) >= 5:
            achievements.append(
                {
                    "id": "builder_5",
                    "title": f"{len(repos)} Repositories Shipped",
                    "description": "Consistent portfolio building on GitHub.",
                    "source": "github",
                    "badge": "Builder",
                }
            )
    if gh_streaks.get("longest") and gh_streaks["longest"] >= 2:
        achievements.append(
            {
                "id": "gh_streak",
                "title": f"{gh_streaks['longest']}-Day GitHub Best Streak",
                "description": f"Verified across your last 365 days of GitHub contributions.",
                "source": "github",
                "badge": "Consistency",
            }
        )
    if lc_snap and (lc_snap.total_solved or 0) > 0:
        solved = lc_snap.total_solved or 0
        achievements.append(
            {
                "id": "lc_solved",
                "title": f"{solved} LeetCode Problems Solved",
                "description": f"Easy: {lc_snap.easy_solved} · Medium: {lc_snap.medium_solved} · Hard: {lc_snap.hard_solved}",
                "source": "leetcode",
                "badge": "Problem Solver",
            }
        )
        if lc_snap.contest_rating and lc_snap.contest_rating >= 1500:
            achievements.append(
                {
                    "id": "lc_contest",
                    "title": f"{round(lc_snap.contest_rating)} Contest Rating",
                    "description": f"Attended {lc_snap.contests_attended or 0} rated contests.",
                    "source": "leetcode",
                    "badge": "Competitor",
                }
            )

    # Stale repos (non-fork repos not pushed in 30+ days)
    stale_repos: list[dict[str, Any]] = []
    now_dt = datetime.now(timezone.utc)
    for r in repos:
        if r.is_fork or not r.pushed_at:
            continue
        try:
            pushed_dt = datetime.fromisoformat(r.pushed_at.replace("Z", "+00:00"))
            days_ago = (now_dt - pushed_dt).days
            if days_ago >= 30:
                stale_repos.append(
                    {
                        "name": r.name,
                        "full_name": r.full_name,
                        "days_since_push": days_ago,
                        "pushed_at": r.pushed_at,
                        "language": r.language,
                        "html_url": r.html_url,
                    }
                )
        except Exception:
            continue
    stale_repos.sort(key=lambda x: x["days_since_push"], reverse=True)

    # LeetCode progress trend across snapshots (if >1 snapshot exists)
    lc_snaps = []
    if user.leetcode_username:
        lc_snaps = (
            db.query(LeetCodeSnapshot)
            .filter(
                LeetCodeSnapshot.user_id == user.id,
                LeetCodeSnapshot.username == user.leetcode_username,
            )
            .order_by(LeetCodeSnapshot.captured_at.asc())
            .limit(30)
            .all()
        )
    lc_trend = [
        {
            "date": s.captured_at.strftime("%b %d"),
            "timestamp": s.captured_at.isoformat(),
            "total": s.total_solved,
            "easy": s.easy_solved,
            "medium": s.medium_solved,
            "hard": s.hard_solved,
            "rating": s.contest_rating,
        }
        for s in lc_snaps
    ]

    # Weak DSA topics from real topic stats
    weak_topics: list[dict[str, Any]] = []
    if lc_snap and lc_snap.topic_stats:
        sorted_asc = sorted(lc_snap.topic_stats, key=lambda x: x.get("solved", 0))
        weak_topics = sorted_asc[:8]

    # Combined coding consistency score (transparent, only calculated from available data)
    consistency_components = []
    if gh_has_calendar and gh_last_30 is not None:
        gh_active_30 = sum(1 for i in range(30) if gh_day_map.get((today - timedelta(days=i)).isoformat(), 0) > 0)
        consistency_components.append(min(100, round((gh_active_30 / 15) * 100)))
    if lc_has_calendar and lc_last_30 is not None:
        lc_active_30 = sum(1 for i in range(30) if lc_day_map.get((today - timedelta(days=i)).isoformat(), 0) > 0)
        consistency_components.append(min(100, round((lc_active_30 / 15) * 100)))
    consistency_score = round(sum(consistency_components) / len(consistency_components)) if consistency_components else None

    return {
        "github": {
            "status": user.github_status,
            "username": user.github_username,
            "name": user.github_name,
            "avatar": user.github_avatar,
            "bio": user.github_bio,
            "location": user.github_location,
            "blog": user.github_blog,
            "company": user.github_company,
            "profile_url": user.github_profile_url,
            "followers": user.github_followers,
            "following": user.github_following,
            "public_repos": user.github_public_repos,
            "tracked_repos": len(repos),
            "total_stars": total_stars if repos else (0 if user.github_status in ("connected", "oauth_connected") else None),
            "total_forks": total_forks if repos else (0 if user.github_status in ("connected", "oauth_connected") else None),
            "pr_count": len(prs) if user.github_status in ("connected", "oauth_connected") else None,
            "open_prs": sum(1 for p in prs if p.state == "open") if user.github_status in ("connected", "oauth_connected") else None,
            "recent_event_commits": push_events_commits if events else None,
            "year_contributions": gh_year_total,
            "last_7_days": gh_last_7,
            "prev_7_days": gh_prev_7,
            "last_30_days": gh_last_30,
            "streaks": gh_streaks,
            "languages": languages,
            "stale_repos": stale_repos,
            "contributions_source": user.github_contributions_source,
            "oauth_connected": user.github_oauth_connected,
            "rate_limit_remaining": user.github_rate_limit_remaining,
            "rate_limit_total": user.github_rate_limit_total,
            "rate_limit_reset_at": user.github_rate_limit_reset_at,
            "last_synced_at": user.github_last_synced_at.isoformat() if user.github_last_synced_at else None,
            "error": user.github_error,
            "calendar_available": gh_has_calendar,
        },
        "leetcode": {
            "status": user.leetcode_status,
            "username": user.leetcode_username,
            "error": user.leetcode_error,
            "source": user.leetcode_source,
            "last_synced_at": user.leetcode_last_synced_at.isoformat() if user.leetcode_last_synced_at else None,
            "available": lc_snap is not None,
            "total_solved": lc_snap.total_solved if lc_snap else None,
            "easy_solved": lc_snap.easy_solved if lc_snap else None,
            "medium_solved": lc_snap.medium_solved if lc_snap else None,
            "hard_solved": lc_snap.hard_solved if lc_snap else None,
            "total_questions": lc_snap.total_questions if lc_snap else None,
            "total_easy": lc_snap.total_easy if lc_snap else None,
            "total_medium": lc_snap.total_medium if lc_snap else None,
            "total_hard": lc_snap.total_hard if lc_snap else None,
            "ranking": lc_snap.ranking if lc_snap else None,
            "contribution_point": lc_snap.contribution_point if lc_snap else None,
            "reputation": lc_snap.reputation if lc_snap else None,
            "acceptance_rate": lc_snap.acceptance_rate if lc_snap else None,
            "contest_rating": lc_snap.contest_rating if lc_snap else None,
            "contest_global_ranking": lc_snap.contest_global_ranking if lc_snap else None,
            "contest_total_participants": lc_snap.contest_total_participants if lc_snap else None,
            "contests_attended": lc_snap.contests_attended if lc_snap else None,
            "contest_top_percentage": lc_snap.contest_top_percentage if lc_snap else None,
            "contest_history": lc_snap.contest_history if lc_snap else [],
            "recent_submissions": lc_snap.recent_submissions if lc_snap else [],
            "topic_stats": lc_snap.topic_stats if lc_snap else [],
            "weak_topics": weak_topics,
            "last_7_days": lc_last_7,
            "prev_7_days": lc_prev_7,
            "last_30_days": lc_last_30,
            "streaks": lc_streaks,
            "trend": lc_trend,
            "calendar_available": lc_has_calendar,
        },
        "combined": {
            "streaks": combined_streaks,
            "consistency_score": consistency_score,
            "daily_30d": daily_30d,
            "weekly_12w": weekly_12w,
            "heatmap": heatmap,
            "achievements": achievements,
            "total_7d": (gh_last_7 or 0) + (lc_last_7 or 0) if (gh_last_7 is not None or lc_last_7 is not None) else None,
            "prev_7d": (gh_prev_7 or 0) + (lc_prev_7 or 0) if (gh_prev_7 is not None or lc_prev_7 is not None) else None,
        },
    }
