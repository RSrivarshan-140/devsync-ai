from typing import Any
import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AIInsight, GitHubRepo, User
from app.services.metrics_service import build_combined_metrics


# Curated, real LeetCode problem catalog for weak-area recommendations (no fake progress)
CURATED_PROBLEMS: dict[str, list[dict[str, str]]] = {
    "Array": [
        {"title": "Two Sum", "slug": "two-sum", "difficulty": "Easy", "topic": "Array"},
        {"title": "Product of Array Except Self", "slug": "product-of-array-except-self", "difficulty": "Medium", "topic": "Array"},
        {"title": "Trapping Rain Water", "slug": "trapping-rain-water", "difficulty": "Hard", "topic": "Array"},
    ],
    "Hash Table": [
        {"title": "Group Anagrams", "slug": "group-anagrams", "difficulty": "Medium", "topic": "Hash Table"},
        {"title": "Subarray Sum Equals K", "slug": "subarray-sum-equals-k", "difficulty": "Medium", "topic": "Hash Table"},
    ],
    "Dynamic Programming": [
        {"title": "Climbing Stairs", "slug": "climbing-stairs", "difficulty": "Easy", "topic": "Dynamic Programming"},
        {"title": "Coin Change", "slug": "coin-change", "difficulty": "Medium", "topic": "Dynamic Programming"},
        {"title": "Longest Increasing Subsequence", "slug": "longest-increasing-subsequence", "difficulty": "Medium", "topic": "Dynamic Programming"},
        {"title": "Edit Distance", "slug": "edit-distance", "difficulty": "Medium", "topic": "Dynamic Programming"},
    ],
    "Binary Search": [
        {"title": "Binary Search", "slug": "binary-search", "difficulty": "Easy", "topic": "Binary Search"},
        {"title": "Search in Rotated Sorted Array", "slug": "search-in-rotated-sorted-array", "difficulty": "Medium", "topic": "Binary Search"},
        {"title": "Koko Eating Bananas", "slug": "koko-eating-bananas", "difficulty": "Medium", "topic": "Binary Search"},
    ],
    "Sliding Window": [
        {"title": "Best Time to Buy and Sell Stock", "slug": "best-time-to-buy-and-sell-stock", "difficulty": "Easy", "topic": "Sliding Window"},
        {"title": "Longest Substring Without Repeating Characters", "slug": "longest-substring-without-repeating-characters", "difficulty": "Medium", "topic": "Sliding Window"},
        {"title": "Minimum Window Substring", "slug": "minimum-window-substring", "difficulty": "Hard", "topic": "Sliding Window"},
    ],
    "Graph": [
        {"title": "Number of Islands", "slug": "number-of-islands", "difficulty": "Medium", "topic": "Graph"},
        {"title": "Course Schedule", "slug": "course-schedule", "difficulty": "Medium", "topic": "Graph"},
        {"title": "Rotting Oranges", "slug": "rotting-oranges", "difficulty": "Medium", "topic": "Graph"},
    ],
    "Tree": [
        {"title": "Maximum Depth of Binary Tree", "slug": "maximum-depth-of-binary-tree", "difficulty": "Easy", "topic": "Tree"},
        {"title": "Lowest Common Ancestor of a Binary Tree", "slug": "lowest-common-ancestor-of-a-binary-tree", "difficulty": "Medium", "topic": "Tree"},
        {"title": "Binary Tree Level Order Traversal", "slug": "binary-tree-level-order-traversal", "difficulty": "Medium", "topic": "Tree"},
    ],
    "Two Pointers": [
        {"title": "Valid Palindrome", "slug": "valid-palindrome", "difficulty": "Easy", "topic": "Two Pointers"},
        {"title": "3Sum", "slug": "3sum", "difficulty": "Medium", "topic": "Two Pointers"},
        {"title": "Container With Most Water", "slug": "container-with-most-water", "difficulty": "Medium", "topic": "Two Pointers"},
    ],
    "Backtracking": [
        {"title": "Subsets", "slug": "subsets", "difficulty": "Medium", "topic": "Backtracking"},
        {"title": "Combination Sum", "slug": "combination-sum", "difficulty": "Medium", "topic": "Backtracking"},
    ],
    "Heap (Priority Queue)": [
        {"title": "Kth Largest Element in an Array", "slug": "kth-largest-element-in-an-array", "difficulty": "Medium", "topic": "Heap (Priority Queue)"},
        {"title": "Merge k Sorted Lists", "slug": "merge-k-sorted-lists", "difficulty": "Hard", "topic": "Heap (Priority Queue)"},
    ],
}


def get_recommended_problems(weak_topics: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    recs: list[dict[str, Any]] = []
    seen_slugs: set[str] = set()

    if weak_topics:
        for t in weak_topics:
            tag = t.get("tag", "")
            for key, probs in CURATED_PROBLEMS.items():
                if key.lower() in tag.lower() or tag.lower() in key.lower():
                    for p in probs[:2]:
                        if p["slug"] not in seen_slugs:
                            seen_slugs.add(p["slug"])
                            recs.append(
                                {
                                    **p,
                                    "url": f"https://leetcode.com/problems/{p['slug']}/",
                                    "reason": f"Low solved count in {tag} ({t.get('solved', 0)} solved).",
                                }
                            )

    # Fill remaining with foundational interview problems
    for key in ["Array", "Two Pointers", "Sliding Window", "Binary Search", "Dynamic Programming", "Graph"]:
        for p in CURATED_PROBLEMS[key]:
            if len(recs) >= 9:
                break
            if p["slug"] not in seen_slugs:
                seen_slugs.add(p["slug"])
                recs.append(
                    {
                        **p,
                        "url": f"https://leetcode.com/problems/{p['slug']}/",
                        "reason": "Core placement & interview pattern.",
                    }
                )
    return recs[:9]


def _build_context_summary(db: Session, user: User) -> tuple[str, dict[str, Any]]:
    metrics = build_combined_metrics(db, user)
    gh = metrics["github"]
    lc = metrics["leetcode"]
    repos = db.query(GitHubRepo).filter(GitHubRepo.user_id == user.id).all()
    top_repos = sorted(repos, key=lambda r: r.stargazers_count, reverse=True)[:5]
    missing_desc = [r.name for r in repos if not r.description]
    missing_topics = [r.name for r in repos if not r.topics]

    lines = [
        f"GitHub Username: {gh['username']} (status: {gh['status']})",
        f"- Public repos: {gh['public_repos']} | Tracked repos: {gh['tracked_repos']} | Stars: {gh['total_stars']} | Forks: {gh['total_forks']}",
        f"- Followers: {gh['followers']} | PRs authored: {gh['pr_count']}",
        f"- Contributions (last 365d): {gh['year_contributions']} | Last 30d: {gh['last_30_days']} | Last 7d: {gh['last_7_days']} (prior 7d: {gh['prev_7_days']})",
        f"- Current streak: {gh['streaks']['current']}d | Longest streak: {gh['streaks']['longest']}d",
        f"- Languages: {', '.join(f'{l['name']} ({l['count']})' for l in gh['languages']) or 'None'}",
        f"- Top repos: {', '.join(f'{r.name} ({r.stargazers_count}★, {r.language or 'N/A'})' for r in top_repos) or 'None'}",
        f"- Repos missing description: {', '.join(missing_desc) or 'None'}",
        f"- Repos missing topics: {', '.join(missing_topics) or 'None'}",
        f"- Stale repos (30d+): {', '.join(f'{r['name']} ({r['days_since_push']}d)' for r in gh['stale_repos'][:5]) or 'None'}",
        "",
        f"LeetCode Username: {lc['username']} (status: {lc['status']})",
    ]
    if lc["available"]:
        lines += [
            f"- Solved: {lc['total_solved']} (Easy: {lc['easy_solved']}, Medium: {lc['medium_solved']}, Hard: {lc['hard_solved']})",
            f"- Ranking: {lc['ranking']} | Acceptance rate: {lc['acceptance_rate']}%",
            f"- Contest rating: {lc['contest_rating']} | Contests attended: {lc['contests_attended']}",
            f"- Submissions last 7d: {lc['last_7_days']} (prior 7d: {lc['prev_7_days']})",
            f"- Weak topics: {', '.join(f'{t['tag']} ({t['solved']})' for t in lc['weak_topics']) or 'Unavailable'}",
        ]
    else:
        lines.append(f"- LeetCode stats unavailable: {lc['error'] or 'Not connected'}")

    return "\n".join(lines), {
        "metrics": metrics,
        "missing_desc": missing_desc,
        "missing_topics": missing_topics,
        "top_repos": top_repos,
    }


async def _call_llm(system_prompt: str, user_prompt: str) -> tuple[str, str] | None:
    if settings.GEMINI_API_KEY:
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
            )
            async with httpx.AsyncClient(timeout=25.0) as client:
                r = await client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 900},
                    },
                )
            if r.status_code == 200:
                text = (
                    r.json()["candidates"][0]["content"]["parts"][0]["text"]
                )
                return text.strip(), "gemini"
        except Exception:
            pass

    if settings.OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                r = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.4,
                        "max_tokens": 900,
                    },
                )
            if r.status_code == 200:
                text = r.json()["choices"][0]["message"]["content"]
                return text.strip(), "openai"
        except Exception:
            pass

    if settings.ANTHROPIC_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                r = await client.post(
                    "https://api.anthropic.com/v1/messages",
                    headers={
                        "x-api-key": settings.ANTHROPIC_API_KEY,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-3-5-haiku-latest",
                        "max_tokens": 900,
                        "system": system_prompt,
                        "messages": [{"role": "user", "content": user_prompt}],
                    },
                )
            if r.status_code == 200:
                text = r.json()["content"][0]["text"]
                return text.strip(), "anthropic"
        except Exception:
            pass

    return None


def _generate_data_engine_insight(kind: str, prompt: str | None, ctx: dict[str, Any]) -> tuple[str, str, dict[str, Any]]:
    metrics = ctx["metrics"]
    gh = metrics["github"]
    lc = metrics["leetcode"]
    missing_desc: list[str] = ctx["missing_desc"]
    missing_topics: list[str] = ctx["missing_topics"]
    top_repos: list[GitHubRepo] = ctx["top_repos"]
    recs = get_recommended_problems(lc.get("weak_topics"))

    gh_30 = gh["last_30_days"]
    gh_7 = gh["last_7_days"]
    gh_prev = gh["prev_7_days"]
    gh_streak = gh["streaks"]["current"]
    gh_best = gh["streaks"]["longest"]

    if kind == "repo_advice":
        title = "GitHub Portfolio & Repository Audit"
        bullets = []
        if top_repos:
            lead = top_repos[0]
            bullets.append(
                f"### Flagship Repository: `{lead.name}` ({lead.stargazers_count}★)\n"
                f"This is your strongest signal on GitHub (`{lead.language or 'Multi-language'}`). Keep it pinned, add architecture diagrams + live demo GIF, and publish tagged releases."
            )
        if missing_desc:
            bullets.append(
                f"### Add Missing Descriptions ({len(missing_desc)} repos)\n"
                f"Repositories without descriptions hurt recruiter scanability: {', '.join(f'`{n}`' for n in missing_desc[:6])}. "
                "Write a crisp 1-sentence value proposition including tech stack."
            )
        if missing_topics:
            bullets.append(
                f"### Add Searchable Topics ({len(missing_topics)} repos)\n"
                f"Tag repositories with keywords like `python`, `fastapi`, `react`, `typescript`, `ai`: {', '.join(f'`{n}`' for n in missing_topics[:6])}."
            )
        if gh["stale_repos"]:
            stale_str = ", ".join(f"`{r['name']}` ({r['days_since_push']}d idle)" for r in gh["stale_repos"][:5])
            bullets.append(
                f"### Refresh Stale Repositories\n"
                f"Repositories with no push in 30+ days: {stale_str}. Add unit tests, update dependencies, or archive unused sandboxes like `hello-world`."
            )
        if not bullets:
            bullets.append("Your repositories look well-maintained with no immediate metadata gaps detected.")
        content = "\n\n".join(bullets)
        return title, content, {"recommendations": recs[:4]}

    if kind == "weak_topics":
        title = "DSA Weak Area Analysis & Practice Queue"
        if lc["available"] and lc["weak_topics"]:
            weak_lines = "\n".join(
                f"- **{t['tag']}** ({t['level']}): `{t['solved']}` solved" for t in lc["weak_topics"][:6]
            )
            prob_lines = "\n".join(
                f"- [{p['title']}]({p['url']}) — *{p['difficulty']}* ({p['topic']}): {p['reason']}"
                for p in recs[:6]
            )
            content = (
                f"### Lowest Coverage Topics for `@{lc['username']}`\n{weak_lines}\n\n"
                f"### Difficulty Balance\n"
                f"Solved **{lc['total_solved']}** total — Easy: `{lc['easy_solved']}`, Medium: `{lc['medium_solved']}`, Hard: `{lc['hard_solved']}`. "
                "Aim for ~60% Medium problems to build strong interview fluency.\n\n"
                f"### Recommended Next Problems\n{prob_lines}"
            )
        elif lc["available"]:
            content = (
                f"### Verified LeetCode Stats for `@{lc['username']}`\n"
                f"Solved **{lc['total_solved']}** total (Easy: `{lc['easy_solved']}`, Medium: `{lc['medium_solved']}`, Hard: `{lc['hard_solved']}`). "
                "Granular topic tags are currently rate-limited by the upstream public API.\n\n"
                "### Recommended Core Interview Queue\n"
                + "\n".join(f"- [{p['title']}]({p['url']}) — *{p['difficulty']}* ({p['topic']})" for p in recs[:6])
            )
        else:
            content = (
                f"### LeetCode Data Unavailable (`{lc['status']}`)\n"
                f"{lc['error'] or 'No verified LeetCode profile is connected yet.'}\n\n"
                "Because DevSync AI **never fabricates problem counts or weak topics**, connect a valid LeetCode username in **Account Settings** to unlock personalized tag-level weakness analysis.\n\n"
                "### Core DSA Starter Queue (General)\n"
                + "\n".join(f"- [{p['title']}]({p['url']}) — *{p['difficulty']}* ({p['topic']})" for p in recs[:6])
            )
        return title, content, {"recommendations": recs[:6]}

    if kind == "weekly_plan":
        title = "Personalized 7-Day Coding & DSA Plan"
        focus_repo = gh["stale_repos"][0]["name"] if gh["stale_repos"] else (top_repos[0].name if top_repos else "your flagship project")
        weak_tag = lc["weak_topics"][0]["tag"] if (lc["available"] and lc["weak_topics"]) else "Sliding Window & Two Pointers"
        content = (
            f"Built from your real GitHub (`@{gh['username']}`) and LeetCode status (`{lc['status']}`):\n\n"
            f"- **Mon:** Solve 2 {weak_tag} problems (1 Easy warm-up, 1 Medium). Audit `{focus_repo}` README and open issues.\n"
            f"- **Tue:** Ship 1 focused commit or refactor in `{focus_repo}`. Write notes on time/space complexity.\n"
            f"- **Wed:** Practice 2 Binary Search or Hash Table Mediums. Review edge cases (duplicates, overflow, empty inputs).\n"
            f"- **Thu:** Add tests or CI check to your top active repo. Clean up missing repo descriptions/topics.\n"
            f"- **Fri:** Solve 1 Graph/Tree traversal Medium + 1 Dynamic Programming problem.\n"
            f"- **Sat:** Open a PR or build a small vertical feature slice on GitHub; optionally join a LeetCode Weekly Contest.\n"
            f"- **Sun:** Review weekly summary inside DevSync AI, revisit any unsolved problems, and plan next week's target."
        )
        return title, content, {"recommendations": recs[:5]}

    if kind == "trend_explanation":
        title = "Performance Trend Explanation"
        parts = []
        if gh_7 is not None and gh_prev is not None:
            diff = gh_7 - gh_prev
            direction = "up" if diff > 0 else ("down" if diff < 0 else "flat")
            parts.append(
                f"### GitHub Momentum ({direction.upper()})\n"
                f"You recorded **{gh_7}** contributions in the last 7 days vs **{gh_prev}** in the previous 7 days "
                f"and **{gh_30}** across the past 30 days. Current streak: `{gh_streak}d` (best 365d streak: `{gh_best}d`)."
            )
        else:
            parts.append("### GitHub Momentum\nContribution calendar data is not yet synced.")

        if lc["available"]:
            parts.append(
                f"### LeetCode Momentum\n"
                f"Total solved: **{lc['total_solved']}** (Easy `{lc['easy_solved']}` / Medium `{lc['medium_solved']}` / Hard `{lc['hard_solved']}`). "
                f"Submissions last 7 days: `{lc['last_7_days']}` vs prior 7 days: `{lc['prev_7_days']}`."
            )
        else:
            parts.append(
                f"### LeetCode Momentum\nUnavailable (`{lc['status']}`). Once a valid LeetCode username is verified, DevSync AI tracks daily submissions and snapshot deltas over time."
            )
        return title, "\n\n".join(parts), {"recommendations": recs[:3]}

    # Default: analysis or custom chat prompt
    title = "Unified Progress Analysis" if kind == "analysis" else "DevSync AI Response"
    lang_summary = ", ".join(f"{l['name']} ({l['percentage']}%)" for l in gh["languages"][:4]) or "none detected yet"
    gh_block = (
        f"- **GitHub (`@{gh['username']}`):** `{gh['public_repos']}` public repos, `{gh['total_stars']}` total stars, "
        f"`{gh['year_contributions']}` contributions (365d), `{gh['last_30_days']}` (30d), current streak `{gh_streak}d`.\n"
        f"- **Primary Languages:** {lang_summary}.\n"
        f"- **Portfolio Gaps:** `{len(missing_desc)}` repo(s) missing descriptions, `{len(missing_topics)}` missing topics, `{len(gh['stale_repos'])}` stale (30d+)."
    )
    lc_block = (
        f"- **LeetCode (`@{lc['username']}`):** `{lc['total_solved']}` solved "
        f"(Easy `{lc['easy_solved']}` · Medium `{lc['medium_solved']}` · Hard `{lc['hard_solved']}`), "
        f"contest rating `{lc['contest_rating'] or 'N/A'}`."
        if lc["available"]
        else f"- **LeetCode (`@{lc['username']}`):** Unavailable — {(lc['error'] or lc['status']).rstrip('.')}. Double-check your username slug in Account Settings."
    )
    prompt_note = f"> Question: *{prompt}*\n\n" if prompt else ""
    content = (
        f"{prompt_note}### Snapshot Summary (Verified Real Data)\n{gh_block}\n{lc_block}\n\n"
        f"### Top 3 Actionable Next Steps\n"
        f"1. **Protect Coding Consistency:** Target at least 1 meaningful commit on GitHub every 48 hours to move from `{gh['last_7_days']}` weekly contributions toward a steady 10–14/week rhythm.\n"
        f"2. **Sharpen Portfolio Signals:** Add crisp descriptions, topic tags, and demo links to your highest-star and newest repositories.\n"
        f"3. **{'Balance DSA Difficulty' if lc['available'] else 'Connect Valid LeetCode Profile'}:** "
        + (
            "Focus on Medium-difficulty problems in your lowest-coverage topic tags."
            if lc["available"]
            else "Verify your exact LeetCode handle (`leetcode.com/u/<username>/`) so DevSync AI can analyze solved counts, contest ratings, and weak topics."
        )
    )
    return title, content, {"recommendations": recs[:5]}


async def generate_ai_insight(
    db: Session, user: User, kind: str, prompt: str | None = None
) -> AIInsight:
    context_text, ctx = _build_context_summary(db, user)
    recs = get_recommended_problems(ctx["metrics"]["leetcode"].get("weak_topics"))

    llm_result = None
    if settings.GEMINI_API_KEY or settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        system_prompt = (
            "You are DevSync AI, an honest, concise developer career & DSA coach for college students. "
            "Use ONLY the real verified profile data provided below. NEVER invent fake numbers, commits, "
            "or LeetCode solves. If LeetCode data is unavailable, clearly acknowledge it and still give "
            "practical advice. Use clean markdown headings and bullet lists."
        )
        task_map = {
            "analysis": "Provide a concise unified analysis of the user's GitHub + LeetCode progress and top 3 priorities.",
            "weekly_plan": "Create a concrete 7-day learning plan balancing GitHub project work and LeetCode practice.",
            "weak_topics": "Identify weak DSA topics based strictly on the provided stats and recommend specific LeetCode problems.",
            "repo_advice": "Audit the user's GitHub repositories and suggest high-impact portfolio improvements.",
            "trend_explanation": "Explain the user's recent 7-day vs previous 7-day and 30-day activity trends clearly.",
        }
        user_msg = f"VERIFIED USER DATA:\n{context_text}\n\nTASK:\n{prompt or task_map.get(kind, task_map['analysis'])}"
        llm_result = await _call_llm(system_prompt, user_msg)

    if llm_result:
        content, provider = llm_result
        titles = {
            "analysis": "Unified Progress Analysis",
            "weekly_plan": "Personalized 7-Day Learning Plan",
            "weak_topics": "Weak DSA Topics & Recommendations",
            "repo_advice": "GitHub Portfolio Audit",
            "trend_explanation": "Performance Trend Explanation",
            "chat": "DevSync AI Coach",
        }
        title = titles.get(kind, "DevSync AI Insight")
        structured = {"recommendations": recs[:6]}
    else:
        title, content, structured = _generate_data_engine_insight(kind, prompt, ctx)
        provider = "data_engine"

    record = AIInsight(
        user_id=user.id,
        kind=kind,
        title=title,
        prompt=prompt,
        content=content,
        structured_json=structured,
        provider=provider,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
