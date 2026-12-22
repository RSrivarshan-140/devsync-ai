import base64
import time
from datetime import datetime, timezone
from typing import Any
import httpx
from sqlalchemy.orm import Session

from app.models import (
    GitHubContribution,
    GitHubEvent,
    GitHubPullRequest,
    GitHubRepo,
    GitOperationLog,
    SyncLog,
    User,
)
from app.security import decrypt_secret


GITHUB_API = "https://api.github.com"
GITHUB_GRAPHQL = "https://api.github.com/graphql"
CONTRIB_FALLBACK_API = "https://github-contributions-api.jogruber.de/v4"


def _headers(token: str | None = None) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "DevSyncAI/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _extract_rate_limit(resp: httpx.Response, user: User) -> None:
    rem = resp.headers.get("X-RateLimit-Remaining")
    tot = resp.headers.get("X-RateLimit-Limit")
    rst = resp.headers.get("X-RateLimit-Reset")
    if rem is not None and rem.isdigit():
        user.github_rate_limit_remaining = int(rem)
    if tot is not None and tot.isdigit():
        user.github_rate_limit_total = int(tot)
    if rst is not None and rst.isdigit():
        user.github_rate_limit_reset_at = datetime.fromtimestamp(
            int(rst), tz=timezone.utc
        ).isoformat()


def _summarize_event(event: dict[str, Any]) -> tuple[str, int]:
    etype = event.get("type", "Event")
    payload = event.get("payload") or {}
    repo = (event.get("repo") or {}).get("name", "")
    commit_count = 0

    if etype == "PushEvent":
        commits = payload.get("commits") or []
        size = payload.get("size") or len(commits) or 0
        commit_count = int(size)
        branch = (payload.get("ref") or "").replace("refs/heads/", "")
        if commit_count:
            return f"Pushed {commit_count} commit{'s' if commit_count != 1 else ''} to {branch or 'branch'}", commit_count
        return f"Updated {branch or 'branch'} in {repo}", 0
    if etype == "CreateEvent":
        ref_type = payload.get("ref_type", "resource")
        ref = payload.get("ref") or ""
        return f"Created {ref_type}{f' {ref}' if ref else ''} in {repo}", 0
    if etype == "PullRequestEvent":
        action = payload.get("action", "updated")
        pr_title = (payload.get("pull_request") or {}).get("title", "")
        return f"{action.capitalize()} PR: {pr_title or repo}", 0
    if etype == "IssuesEvent":
        action = payload.get("action", "updated")
        title = (payload.get("issue") or {}).get("title", "")
        return f"{action.capitalize()} issue: {title or repo}", 0
    if etype == "WatchEvent":
        return f"Starred {repo}", 0
    if etype == "ForkEvent":
        return f"Forked {repo}", 0
    if etype == "MemberEvent":
        action = payload.get("action", "updated")
        member = (payload.get("member") or {}).get("login", "collaborator")
        return f"{action.capitalize()} collaborator {member} on {repo}", 0
    if etype == "IssueCommentEvent":
        return f"Commented on issue/PR in {repo}", 0
    if etype == "ReleaseEvent":
        tag = (payload.get("release") or {}).get("tag_name", "")
        return f"Published release {tag} in {repo}", 0
    return f"{etype.replace('Event', '')} in {repo}", 0


async def _fetch_graphql_contributions(
    client: httpx.AsyncClient, username: str, token: str
) -> list[dict[str, Any]] | None:
    query = """
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
    """
    level_map = {
        "NONE": 0,
        "FIRST_QUARTILE": 1,
        "SECOND_QUARTILE": 2,
        "THIRD_QUARTILE": 3,
        "FOURTH_QUARTILE": 4,
    }
    resp = await client.post(
        GITHUB_GRAPHQL,
        json={"query": query, "variables": {"login": username}},
        headers=_headers(token),
    )
    if resp.status_code != 200:
        return None
    body = resp.json()
    weeks = (
        (((body.get("data") or {}).get("user") or {}).get("contributionsCollection") or {})
        .get("contributionCalendar", {})
        .get("weeks")
    )
    if not weeks:
        return None
    days: list[dict[str, Any]] = []
    for w in weeks:
        for d in w.get("contributionDays", []):
            days.append(
                {
                    "date": d["date"],
                    "count": int(d.get("contributionCount", 0)),
                    "level": level_map.get(d.get("contributionLevel", "NONE"), 0),
                }
            )
    return days


async def _fetch_public_contributions(
    client: httpx.AsyncClient, username: str
) -> list[dict[str, Any]] | None:
    resp = await client.get(
        f"{CONTRIB_FALLBACK_API}/{username}?y=last",
        headers={"User-Agent": "DevSyncAI/1.0"},
    )
    if resp.status_code != 200:
        return None
    data = resp.json()
    contribs = data.get("contributions")
    if not isinstance(contribs, list):
        return None
    return [
        {
            "date": str(item["date"]),
            "count": int(item.get("count", 0)),
            "level": int(item.get("level", 0)),
        }
        for item in contribs
        if item.get("date")
    ]


async def sync_github_profile(
    db: Session, user: User, trigger: str = "manual"
) -> dict[str, Any]:
    started = time.perf_counter()
    username = (user.github_username or "").strip()
    if not username:
        user.github_status = "unconfigured"
        user.github_error = "No GitHub username configured."
        db.commit()
        return {"ok": False, "status": "unconfigured", "message": user.github_error}

    token = decrypt_secret(user.github_access_token_encrypted)
    headers = _headers(token)
    notes: list[str] = []

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            # 1. Profile
            prof_resp = await client.get(f"{GITHUB_API}/users/{username}", headers=headers)
            _extract_rate_limit(prof_resp, user)

            if prof_resp.status_code == 404:
                user.github_status = "not_found"
                user.github_error = f"GitHub user '{username}' was not found."
                duration_ms = int((time.perf_counter() - started) * 1000)
                db.add(
                    SyncLog(
                        user_id=user.id,
                        source="github",
                        trigger=trigger,
                        status="not_found",
                        message=user.github_error,
                        duration_ms=duration_ms,
                    )
                )
                db.commit()
                return {"ok": False, "status": "not_found", "message": user.github_error}

            if prof_resp.status_code == 403 and user.github_rate_limit_remaining == 0:
                user.github_status = "rate_limited"
                user.github_error = (
                    "GitHub API rate limit reached. Connect GitHub OAuth for a 5,000 req/hr limit "
                    "or wait for the reset window."
                )
                duration_ms = int((time.perf_counter() - started) * 1000)
                db.add(
                    SyncLog(
                        user_id=user.id,
                        source="github",
                        trigger=trigger,
                        status="rate_limited",
                        message=user.github_error,
                        duration_ms=duration_ms,
                    )
                )
                db.commit()
                return {"ok": False, "status": "rate_limited", "message": user.github_error}

            if prof_resp.status_code != 200:
                user.github_status = "error"
                user.github_error = f"GitHub API returned HTTP {prof_resp.status_code}."
                duration_ms = int((time.perf_counter() - started) * 1000)
                db.add(
                    SyncLog(
                        user_id=user.id,
                        source="github",
                        trigger=trigger,
                        status="error",
                        message=user.github_error,
                        duration_ms=duration_ms,
                    )
                )
                db.commit()
                return {"ok": False, "status": "error", "message": user.github_error}

            profile = prof_resp.json()
            user.github_username = profile.get("login", username)
            user.github_id = profile.get("id")
            user.github_name = profile.get("name")
            user.github_avatar = profile.get("avatar_url")
            user.github_bio = profile.get("bio")
            user.github_location = profile.get("location")
            user.github_blog = profile.get("blog")
            user.github_company = profile.get("company")
            user.github_followers = int(profile.get("followers", 0))
            user.github_following = int(profile.get("following", 0))
            user.github_public_repos = int(profile.get("public_repos", 0))
            user.github_account_created_at = profile.get("created_at")
            user.github_profile_url = profile.get("html_url")

            # 2. Repositories (include private repos when OAuth token is present)
            repo_url = (
                f"{GITHUB_API}/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator"
                if token
                else f"{GITHUB_API}/users/{user.github_username}/repos?per_page=100&sort=updated"
            )
            repos_resp = await client.get(repo_url, headers=headers)
            _extract_rate_limit(repos_resp, user)
            if repos_resp.status_code == 200:
                repos_data = repos_resp.json()
                existing_repos = {
                    r.full_name: r
                    for r in db.query(GitHubRepo).filter(GitHubRepo.user_id == user.id).all()
                }
                seen_names: set[str] = set()
                for item in repos_data:
                    fn = item.get("full_name")
                    if not fn:
                        continue
                    seen_names.add(fn)
                    rec = existing_repos.get(fn)
                    if not rec:
                        rec = GitHubRepo(user_id=user.id, full_name=fn, name=item["name"], html_url=item["html_url"])
                        db.add(rec)
                    rec.repo_id = item.get("id")
                    rec.name = item.get("name", fn.split("/")[-1])
                    rec.description = item.get("description")
                    rec.html_url = item.get("html_url", "")
                    rec.homepage = item.get("homepage") or None
                    rec.language = item.get("language")
                    rec.stargazers_count = int(item.get("stargazers_count", 0))
                    rec.forks_count = int(item.get("forks_count", 0))
                    rec.open_issues_count = int(item.get("open_issues_count", 0))
                    rec.size_kb = int(item.get("size", 0))
                    rec.is_private = bool(item.get("private", False))
                    rec.is_fork = bool(item.get("fork", False))
                    rec.default_branch = item.get("default_branch")
                    lic = item.get("license")
                    rec.license_name = lic.get("spdx_id") if isinstance(lic, dict) else None
                    rec.topics = item.get("topics") or []
                    rec.pushed_at = item.get("pushed_at")
                    rec.updated_at = item.get("updated_at")
                    rec.created_at = item.get("created_at")

                for stale_name, stale_rec in existing_repos.items():
                    if stale_name not in seen_names:
                        db.delete(stale_rec)
            else:
                notes.append(f"Repos HTTP {repos_resp.status_code}")

            # 3. Public events (recent activity feed)
            ev_resp = await client.get(
                f"{GITHUB_API}/users/{user.github_username}/events/public?per_page=100",
                headers=headers,
            )
            _extract_rate_limit(ev_resp, user)
            if ev_resp.status_code == 200:
                existing_ids = {
                    row[0]
                    for row in db.query(GitHubEvent.event_id)
                    .filter(GitHubEvent.user_id == user.id)
                    .all()
                }
                for ev in ev_resp.json():
                    eid = str(ev.get("id", ""))
                    if not eid or eid in existing_ids:
                        continue
                    summary, ccount = _summarize_event(ev)
                    db.add(
                        GitHubEvent(
                            user_id=user.id,
                            event_id=eid,
                            event_type=ev.get("type", "Event"),
                            repo_name=(ev.get("repo") or {}).get("name", ""),
                            summary=summary,
                            commit_count=ccount,
                            created_at=ev.get("created_at", ""),
                        )
                    )
            else:
                notes.append(f"Events HTTP {ev_resp.status_code}")

            # 4. Authored Pull Requests via search API (has separate 10/min limit — don't overwrite core quota)
            pr_resp = await client.get(
                f"{GITHUB_API}/search/issues?q=author:{user.github_username}+type:pr&per_page=30&sort=updated",
                headers=headers,
            )
            if pr_resp.status_code == 200:
                existing_pr_urls = {
                    row[0]
                    for row in db.query(GitHubPullRequest.html_url)
                    .filter(GitHubPullRequest.user_id == user.id)
                    .all()
                }
                for pr in pr_resp.json().get("items", []):
                    url = pr.get("html_url", "")
                    if not url:
                        continue
                    repo_url_str = pr.get("repository_url", "")
                    repo_fn = "/".join(repo_url_str.split("/")[-2:]) if repo_url_str else ""
                    if url in existing_pr_urls:
                        rec = (
                            db.query(GitHubPullRequest)
                            .filter(
                                GitHubPullRequest.user_id == user.id,
                                GitHubPullRequest.html_url == url,
                            )
                            .first()
                        )
                        if rec:
                            rec.state = pr.get("state", "open")
                            rec.closed_at = pr.get("closed_at")
                            rec.title = pr.get("title", rec.title)
                    else:
                        db.add(
                            GitHubPullRequest(
                                user_id=user.id,
                                pr_number=int(pr.get("number", 0)),
                                repo_full_name=repo_fn,
                                title=pr.get("title", "Pull Request"),
                                state=pr.get("state", "open"),
                                html_url=url,
                                created_at=pr.get("created_at", ""),
                                closed_at=pr.get("closed_at"),
                            )
                        )
            else:
                notes.append(f"PR search HTTP {pr_resp.status_code}")

            # 5. Full 365-day Contribution Calendar
            contrib_days: list[dict[str, Any]] | None = None
            source_label: str | None = None
            if token:
                try:
                    contrib_days = await _fetch_graphql_contributions(
                        client, user.github_username, token
                    )
                    if contrib_days is not None:
                        source_label = "GitHub GraphQL API (authenticated)"
                except Exception:
                    contrib_days = None

            if contrib_days is None:
                try:
                    contrib_days = await _fetch_public_contributions(
                        client, user.github_username
                    )
                    if contrib_days is not None:
                        source_label = "GitHub Public Contributions Calendar"
                except Exception:
                    contrib_days = None

            if contrib_days is not None:
                existing_contribs = {
                    c.date: c
                    for c in db.query(GitHubContribution)
                    .filter(GitHubContribution.user_id == user.id)
                    .all()
                }
                for d in contrib_days:
                    rec = existing_contribs.get(d["date"])
                    if rec:
                        rec.count = d["count"]
                        rec.level = d["level"]
                    else:
                        db.add(
                            GitHubContribution(
                                user_id=user.id,
                                date=d["date"],
                                count=d["count"],
                                level=d["level"],
                            )
                        )
                user.github_contributions_source = source_label
            else:
                notes.append("Contribution calendar unavailable")

            now = datetime.now(timezone.utc)
            user.github_last_synced_at = now
            user.github_status = "oauth_connected" if token else "connected"
            user.github_error = "; ".join(notes) if notes else None

            duration_ms = int((time.perf_counter() - started) * 1000)
            msg = f"Synced GitHub profile @{user.github_username} ({user.github_public_repos} public repos)"
            if notes:
                msg += f" — notes: {'; '.join(notes)}"

            db.add(
                SyncLog(
                    user_id=user.id,
                    source="github",
                    trigger=trigger,
                    status="partial" if notes else "success",
                    message=msg,
                    duration_ms=duration_ms,
                )
            )
            db.commit()
            return {"ok": True, "status": user.github_status, "message": msg}

    except httpx.TimeoutException:
        user.github_status = "unavailable"
        user.github_error = "GitHub API timed out while syncing."
    except Exception as exc:
        user.github_status = "error"
        user.github_error = f"GitHub sync failed: {str(exc)[:240]}"

    duration_ms = int((time.perf_counter() - started) * 1000)
    db.add(
        SyncLog(
            user_id=user.id,
            source="github",
            trigger=trigger,
            status="error",
            message=user.github_error or "Unknown GitHub sync error",
            duration_ms=duration_ms,
        )
    )
    db.commit()
    return {"ok": False, "status": user.github_status, "message": user.github_error}


async def create_github_repository(
    db: Session,
    user: User,
    name: str,
    description: str,
    private: bool,
    auto_init: bool,
) -> dict[str, Any]:
    token = decrypt_secret(user.github_access_token_encrypted)
    if not token:
        return {
            "ok": False,
            "message": "GitHub OAuth connection is required to create repositories. Connect via Account Settings.",
        }

    payload = {
        "name": name.strip(),
        "description": (description or "").strip(),
        "private": private,
        "auto_init": auto_init,
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            f"{GITHUB_API}/user/repos",
            json=payload,
            headers=_headers(token),
        )
        _extract_rate_limit(resp, user)

    if resp.status_code in (200, 201):
        repo = resp.json()
        db.add(
            GitOperationLog(
                user_id=user.id,
                action="create_repo",
                repo_name=repo.get("full_name", name),
                status="success",
                details_json={"private": private, "auto_init": auto_init, "url": repo.get("html_url")},
                approved_by_user=True,
            )
        )
        db.commit()
        await sync_github_profile(db, user, trigger="git_op")
        return {"ok": True, "message": f"Created repository {repo.get('full_name')}.", "repo": repo}

    err = resp.json().get("message", f"HTTP {resp.status_code}") if resp.content else f"HTTP {resp.status_code}"
    db.add(
        GitOperationLog(
            user_id=user.id,
            action="create_repo",
            repo_name=name,
            status="error",
            details_json={"error": err},
            approved_by_user=True,
        )
    )
    db.commit()
    return {"ok": False, "message": f"Failed to create repository: {err}"}


async def update_github_repository(
    db: Session,
    user: User,
    repo_name: str,
    description: str | None = None,
    homepage: str | None = None,
    topics: list[str] | None = None,
    private: bool | None = None,
) -> dict[str, Any]:
    token = decrypt_secret(user.github_access_token_encrypted)
    if not token or not user.github_username:
        return {
            "ok": False,
            "message": "GitHub OAuth connection is required to update repositories.",
        }

    owner = user.github_username
    patch_body: dict[str, Any] = {}
    if description is not None:
        patch_body["description"] = description
    if homepage is not None:
        patch_body["homepage"] = homepage
    if private is not None:
        patch_body["private"] = private

    async with httpx.AsyncClient(timeout=15.0) as client:
        if patch_body:
            resp = await client.patch(
                f"{GITHUB_API}/repos/{owner}/{repo_name}",
                json=patch_body,
                headers=_headers(token),
            )
            _extract_rate_limit(resp, user)
            if resp.status_code != 200:
                err = resp.json().get("message", f"HTTP {resp.status_code}")
                db.add(
                    GitOperationLog(
                        user_id=user.id,
                        action="update_repo",
                        repo_name=f"{owner}/{repo_name}",
                        status="error",
                        details_json={"error": err},
                        approved_by_user=True,
                    )
                )
                db.commit()
                return {"ok": False, "message": f"Failed to update repository: {err}"}

        if topics is not None:
            clean_topics = [t.strip().lower().replace(" ", "-") for t in topics if t.strip()]
            t_resp = await client.put(
                f"{GITHUB_API}/repos/{owner}/{repo_name}/topics",
                json={"names": clean_topics[:20]},
                headers=_headers(token),
            )
            if t_resp.status_code != 200:
                err = t_resp.json().get("message", f"HTTP {t_resp.status_code}")
                return {"ok": False, "message": f"Updated repo metadata, but topics failed: {err}"}

    db.add(
        GitOperationLog(
            user_id=user.id,
            action="update_repo",
            repo_name=f"{owner}/{repo_name}",
            status="success",
            details_json={"updated": list(patch_body.keys()) + (["topics"] if topics is not None else [])},
            approved_by_user=True,
        )
    )
    db.commit()
    await sync_github_profile(db, user, trigger="git_op")
    return {"ok": True, "message": f"Updated {owner}/{repo_name} successfully."}


async def commit_file_to_repo(
    db: Session,
    user: User,
    repo_name: str,
    path: str,
    content: str,
    commit_message: str,
    branch: str = "main",
) -> dict[str, Any]:
    token = decrypt_secret(user.github_access_token_encrypted)
    if not token or not user.github_username:
        return {
            "ok": False,
            "message": "GitHub OAuth connection is required to commit files.",
        }
    owner = user.github_username
    clean_path = path.lstrip("/")
    url = f"{GITHUB_API}/repos/{owner}/{repo_name}/contents/{clean_path}"

    async with httpx.AsyncClient(timeout=15.0) as client:
        sha = None
        existing = await client.get(url, params={"ref": branch}, headers=_headers(token))
        if existing.status_code == 200:
            sha = existing.json().get("sha")

        body: dict[str, Any] = {
            "message": commit_message,
            "content": base64.b64encode(content.encode("utf-8")).decode("utf-8"),
            "branch": branch,
        }
        if sha:
            body["sha"] = sha

        resp = await client.put(url, json=body, headers=_headers(token))
        _extract_rate_limit(resp, user)

    if resp.status_code in (200, 201):
        commit_url = (resp.json().get("commit") or {}).get("html_url")
        db.add(
            GitOperationLog(
                user_id=user.id,
                action="update_file",
                repo_name=f"{owner}/{repo_name}",
                status="success",
                details_json={"path": clean_path, "branch": branch, "message": commit_message, "url": commit_url},
                approved_by_user=True,
            )
        )
        db.commit()
        return {"ok": True, "message": f"Committed {clean_path} to {owner}/{repo_name} ({branch}).", "url": commit_url}

    err = resp.json().get("message", f"HTTP {resp.status_code}") if resp.content else f"HTTP {resp.status_code}"
    db.add(
        GitOperationLog(
            user_id=user.id,
            action="update_file",
            repo_name=f"{owner}/{repo_name}",
            status="error",
            details_json={"path": clean_path, "error": err},
            approved_by_user=True,
        )
    )
    db.commit()
    return {"ok": False, "message": f"Commit failed: {err}"}
