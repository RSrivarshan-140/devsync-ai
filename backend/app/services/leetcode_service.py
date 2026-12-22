import json
import time
from datetime import datetime, timezone
from typing import Any
import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models import LeetCodeSnapshot, SyncLog, User


# In-memory short TTL cache to respect public endpoint rate limits
_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 300  # 5 minutes


def _parse_calendar(raw: Any) -> dict[str, int]:
    if not raw:
        return {}
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except Exception:
            return {}
    if not isinstance(raw, dict):
        return {}
    out: dict[str, int] = {}
    for k, v in raw.items():
        try:
            ts = int(k)
            date_str = datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")
            out[date_str] = out.get(date_str, 0) + int(v)
        except Exception:
            continue
    return out


def _normalize_recent_submissions(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw[:25]:
        ts = item.get("timestamp")
        iso = None
        if ts is not None:
            try:
                iso = datetime.fromtimestamp(int(ts), tz=timezone.utc).isoformat()
            except Exception:
                iso = None
        out.append(
            {
                "title": item.get("title", "Unknown Problem"),
                "titleSlug": item.get("titleSlug", ""),
                "timestamp": iso,
                "statusDisplay": item.get("statusDisplay", "Unknown"),
                "lang": item.get("lang", ""),
            }
        )
    return out


def _has_user_not_found_error(payload: dict[str, Any]) -> bool:
    errors = payload.get("errors")
    if isinstance(errors, list):
        for err in errors:
            msg = str(err.get("message", "")).lower()
            if "does not exist" in msg or "not found" in msg:
                return True
    return False


async def _fetch_from_primary(client: httpx.AsyncClient, username: str) -> tuple[str, dict[str, Any] | None, str | None]:
    url = f"{settings.LEETCODE_PRIMARY_API}/{username}"
    try:
        resp = await client.get(url, headers={"User-Agent": "DevSyncAI/1.0", "Accept": "application/json"})
    except httpx.TimeoutException:
        return "unavailable", None, "Primary LeetCode public API timed out."
    except Exception as exc:
        return "unavailable", None, f"Primary API error: {str(exc)[:140]}"

    if resp.status_code == 429:
        return "rate_limited", None, "LeetCode public API rate limit reached (HTTP 429). Please retry shortly."
    if resp.status_code == 404:
        return "not_found", None, f"LeetCode user '{username}' was not found."
    if resp.status_code != 200:
        return "unavailable", None, f"Primary LeetCode API returned HTTP {resp.status_code}."

    data = resp.json()
    if _has_user_not_found_error(data):
        return (
            "not_found",
            None,
            f"LeetCode username '{username}' was not found on LeetCode ('That user does not exist'). "
            "Verify your exact profile slug at leetcode.com/u/<username>/.",
        )

    if data.get("totalSolved") is None:
        return "unavailable", None, "Upstream LeetCode API did not return solved statistics."

    # Acceptance rate from matchedUserStats if available
    acceptance_rate = None
    try:
        ac_list = data.get("matchedUserStats", {}).get("acSubmissionNum", [])
        tot_list = data.get("matchedUserStats", {}).get("totalSubmissionNum", [])
        ac_all = next((x["submissions"] for x in ac_list if x.get("difficulty") == "All"), None)
        tot_all = next((x["submissions"] for x in tot_list if x.get("difficulty") == "All"), None)
        if ac_all is not None and tot_all:
            acceptance_rate = round((ac_all / tot_all) * 100, 1)
    except Exception:
        acceptance_rate = None

    normalized: dict[str, Any] = {
        "total_solved": int(data.get("totalSolved", 0)),
        "easy_solved": int(data.get("easySolved", 0)),
        "medium_solved": int(data.get("mediumSolved", 0)),
        "hard_solved": int(data.get("hardSolved", 0)),
        "total_questions": data.get("totalQuestions"),
        "total_easy": data.get("totalEasy"),
        "total_medium": data.get("totalMedium"),
        "total_hard": data.get("totalHard"),
        "ranking": data.get("ranking") if isinstance(data.get("ranking"), int) and data.get("ranking", 0) > 0 else None,
        "contribution_point": data.get("contributionPoint"),
        "reputation": data.get("reputation"),
        "acceptance_rate": acceptance_rate,
        "submission_calendar": _parse_calendar(data.get("submissionCalendar")),
        "recent_submissions": _normalize_recent_submissions(data.get("recentSubmissions")),
        "data_source": "leetcode-api-faisalshohag",
    }
    return "connected", normalized, None


async def _enrich_from_secondary(client: httpx.AsyncClient, username: str, payload: dict[str, Any]) -> None:
    """Best-effort enrichment for contest ratings and DSA skill/topic counts."""
    base = settings.LEETCODE_SECONDARY_API
    try:
        c_resp = await client.get(f"{base}/{username}/contest", headers={"User-Agent": "DevSyncAI/1.0"})
        if c_resp.status_code == 200:
            cd = c_resp.json()
            if not _has_user_not_found_error(cd):
                if cd.get("contestRating") is not None:
                    payload["contest_rating"] = round(float(cd["contestRating"]), 1)
                if cd.get("contestGlobalRanking") is not None:
                    payload["contest_global_ranking"] = int(cd["contestGlobalRanking"])
                if cd.get("totalParticipants") is not None:
                    payload["contest_total_participants"] = int(cd["totalParticipants"])
                if cd.get("contestAttend") is not None:
                    payload["contests_attended"] = int(cd["contestAttend"])
                if cd.get("contestTopPercentage") is not None:
                    payload["contest_top_percentage"] = round(float(cd["contestTopPercentage"]), 2)
                part = cd.get("contestParticipation") or []
                if isinstance(part, list) and part:
                    payload["contest_history"] = [
                        {
                            "title": (p.get("contest") or {}).get("title", "Contest"),
                            "startTime": (p.get("contest") or {}).get("startTime"),
                            "rating": round(float(p.get("rating", 0)), 1),
                            "ranking": p.get("ranking"),
                            "problemsSolved": p.get("problemsSolved"),
                            "totalProblems": p.get("totalProblems"),
                        }
                        for p in part[-20:]
                    ]
    except Exception:
        pass

    try:
        s_resp = await client.get(f"{base}/{username}/skill", headers={"User-Agent": "DevSyncAI/1.0"})
        if s_resp.status_code == 200:
            sd = s_resp.json()
            if not _has_user_not_found_error(sd):
                topics: list[dict[str, Any]] = []
                for level_key, level_label in [
                    ("fundamental", "Fundamental"),
                    ("intermediate", "Intermediate"),
                    ("advanced", "Advanced"),
                ]:
                    for t in sd.get(level_key) or []:
                        if t.get("tagName"):
                            topics.append(
                                {
                                    "tag": t["tagName"],
                                    "slug": t.get("tagSlug", ""),
                                    "level": level_label,
                                    "solved": int(t.get("problemsSolved", 0)),
                                }
                            )
                if topics:
                    payload["topic_stats"] = sorted(topics, key=lambda x: x["solved"], reverse=True)
    except Exception:
        pass


async def _fallback_secondary_solved(
    client: httpx.AsyncClient, username: str
) -> tuple[str, dict[str, Any] | None, str | None]:
    base = settings.LEETCODE_SECONDARY_API
    try:
        resp = await client.get(f"{base}/{username}/solved", headers={"User-Agent": "DevSyncAI/1.0"})
    except Exception as exc:
        return "unavailable", None, f"Secondary LeetCode API error: {str(exc)[:140]}"

    if resp.status_code == 429:
        return "rate_limited", None, "Public LeetCode API rate limit reached (HTTP 429). Please retry shortly."
    if resp.status_code == 404:
        return "not_found", None, f"LeetCode username '{username}' was not found."
    if resp.status_code != 200:
        return "unavailable", None, f"Secondary LeetCode API returned HTTP {resp.status_code}."

    data = resp.json()
    if _has_user_not_found_error(data):
        return (
            "not_found",
            None,
            f"LeetCode username '{username}' was not found on LeetCode ('That user does not exist'). "
            "Verify your exact profile slug at leetcode.com/u/<username>/.",
        )

    if data.get("solvedProblem") is None:
        return "unavailable", None, "Secondary API did not include solved counts."

    return (
        "connected",
        {
            "total_solved": int(data.get("solvedProblem", 0)),
            "easy_solved": int(data.get("easySolved", 0)),
            "medium_solved": int(data.get("mediumSolved", 0)),
            "hard_solved": int(data.get("hardSolved", 0)),
            "data_source": "alfa-leetcode-api",
        },
        None,
    )


async def sync_leetcode_profile(
    db: Session, user: User, trigger: str = "manual", force: bool = False
) -> dict[str, Any]:
    started = time.perf_counter()
    username = (user.leetcode_username or "").strip()
    if not username:
        user.leetcode_status = "unconfigured"
        user.leetcode_error = "No LeetCode username configured."
        db.commit()
        return {"ok": False, "status": "unconfigured", "message": user.leetcode_error}

    now_ts = time.time()
    cache_key = username.lower()
    if not force and cache_key in _CACHE:
        cached_at, cached_res = _CACHE[cache_key]
        if now_ts - cached_at < _CACHE_TTL_SECONDS:
            if cached_res["status"] == "not_found":
                user.leetcode_status = "not_found"
                user.leetcode_error = cached_res["message"]
                user.leetcode_last_synced_at = datetime.now(timezone.utc)
                db.commit()
                return cached_res

    async with httpx.AsyncClient(timeout=15.0) as client:
        status, payload, err_msg = await _fetch_from_primary(client, username)

        # Do NOT retry secondary on definite not_found (saves rate limit!)
        if status == "unavailable":
            s2, p2, e2 = await _fallback_secondary_solved(client, username)
            if s2 == "connected" and p2:
                status, payload, err_msg = s2, p2, None
            elif s2 in ("not_found", "rate_limited"):
                status, err_msg = s2, e2

        if status == "connected" and payload:
            await _enrich_from_secondary(client, username, payload)

    duration_ms = int((time.perf_counter() - started) * 1000)
    now = datetime.now(timezone.utc)

    if status == "connected" and payload:
        snap = LeetCodeSnapshot(
            user_id=user.id,
            username=username,
            captured_at=now,
            total_solved=payload.get("total_solved"),
            easy_solved=payload.get("easy_solved"),
            medium_solved=payload.get("medium_solved"),
            hard_solved=payload.get("hard_solved"),
            total_questions=payload.get("total_questions"),
            total_easy=payload.get("total_easy"),
            total_medium=payload.get("total_medium"),
            total_hard=payload.get("total_hard"),
            ranking=payload.get("ranking"),
            contribution_point=payload.get("contribution_point"),
            reputation=payload.get("reputation"),
            acceptance_rate=payload.get("acceptance_rate"),
            contest_rating=payload.get("contest_rating"),
            contest_global_ranking=payload.get("contest_global_ranking"),
            contest_total_participants=payload.get("contest_total_participants"),
            contests_attended=payload.get("contests_attended"),
            contest_top_percentage=payload.get("contest_top_percentage"),
            contest_history=payload.get("contest_history"),
            submission_calendar=payload.get("submission_calendar"),
            recent_submissions=payload.get("recent_submissions"),
            topic_stats=payload.get("topic_stats"),
            data_source=payload.get("data_source"),
        )
        db.add(snap)
        user.leetcode_status = "connected"
        user.leetcode_error = None
        user.leetcode_source = payload.get("data_source")
        user.leetcode_last_synced_at = now
        msg = f"Synced LeetCode profile @{username} ({payload['total_solved']} solved)"
        db.add(
            SyncLog(
                user_id=user.id,
                source="leetcode",
                trigger=trigger,
                status="success",
                message=msg,
                duration_ms=duration_ms,
            )
        )
        db.commit()
        res = {"ok": True, "status": "connected", "message": msg}
        _CACHE[cache_key] = (now_ts, res)
        return res

    # Failure / Not Found / Rate Limited — NEVER overwrite existing valid snapshot with fake zeroes
    user.leetcode_status = status
    user.leetcode_error = err_msg or "Unable to retrieve LeetCode profile."
    user.leetcode_last_synced_at = now
    db.add(
        SyncLog(
            user_id=user.id,
            source="leetcode",
            trigger=trigger,
            status=status,
            message=user.leetcode_error,
            duration_ms=duration_ms,
        )
    )
    db.commit()
    res = {"ok": False, "status": status, "message": user.leetcode_error}
    if status == "not_found":
        _CACHE[cache_key] = (now_ts, res)
    return res
