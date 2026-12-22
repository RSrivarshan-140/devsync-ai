# DevSync AI — GitHub & LeetCode Activity Manager

Unified developer productivity platform that integrates **real GitHub and LeetCode profile data** into one glassmorphic dashboard with smart automation, streak tracking, AI-powered analysis, and explicit-approval Git operations.

> **Data Integrity Guarantee:** DevSync AI never generates fake commits, contributions, or LeetCode submissions. Unavailable or unverified data is always explicitly labeled instead of replaced with zeros or placeholder values.

## Features
- **GitHub Integration:** Public REST sync + optional secure **OAuth 2.0** flow (Fernet-encrypted tokens stored server-side, HttpOnly sessions, CSRF state validation). Tracks repositories, stars, forks, PRs, languages, public events, rate limits, and 365-day contribution calendar (GraphQL with OAuth, public contributions calendar otherwise).
- **Safe Git Operations (OAuth + Explicit Approval):** Create repositories, update descriptions/topics/homepages, and commit file updates — every action requires explicit confirmation checkbox and logs to an audit trail.
- **LeetCode Integration:** Connects via supported public read-only endpoints (`leetcode-api-faisalshohag.vercel.app` primary, `alfa-leetcode-api.onrender.com` contest/skill enrichment) with caching and rate-limit respect. Explicitly distinguishes `connected`, `not_found`, `rate_limited`, and `unavailable`.
- **Unified Dashboard:** KPI cards, 30-day area chart, 12-week stacked bar chart, language donut, verified achievements, and interactive 52-week heatmap.
- **Smart Automation (`APScheduler`):** Scheduled sync, daily progress reports, weekly summaries, inactivity alerts, activity-decrease detection, and stale repository reminders.
- **AI Intelligence:** Supports live **Gemini**, **OpenAI**, or **Anthropic** via environment variables. When no external API key is configured, runs a transparent local **Data Analytics Engine** grounded strictly in your real synced database records.
- **PostgreSQL-Ready:** Set `DATABASE_URL` to PostgreSQL in production (auto-normalizes `postgres://` URLs). Defaults to local SQLite (`backend/devsync.db`) for effortless local development.

## Local Development

### 1. Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite + TypeScript)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api` requests to `http://localhost:8000`.

## Environment Variables
Copy `.env.example` to `backend/.env` (or configure in Railway / Vercel):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (optional locally; defaults to SQLite) |
| `SESSION_SECRET` | Random secret for session hashing & OAuth CSRF state |
| `ENCRYPTION_KEY` | Fernet key used to encrypt GitHub OAuth tokens at rest |
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID (enables OAuth + repo write ops) |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret |
| `GITHUB_REDIRECT_URI` | `http://localhost:8000/api/auth/github/callback` (or prod URL) |
| `DEFAULT_GITHUB_USERNAME` | Pre-connected GitHub username (`RSrivarshan-140`) |
| `DEFAULT_LEETCODE_USERNAME` | Pre-connected LeetCode username (`R-SRIVARSHAN1`) |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Optional LLM API keys for conversational AI insights |

## Deployment (Railway — Single Service)
This project includes a multi-stage `Dockerfile` and `railway.json` that build the React frontend and serve both the API and SPA from FastAPI with `/api/health` health checks:
1. Create a Railway project and add a **PostgreSQL** service.
2. Deploy this folder (`devsync-ai`) and set `DATABASE_URL`, `ENVIRONMENT=production`, `FRONTEND_URL`, `BACKEND_URL`, `SESSION_SECRET`, `ENCRYPTION_KEY`, and optionally `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and an AI API key.
3. Alternatively deploy the frontend separately to **Vercel** (`vercel.json` included) with `VITE_API_URL` pointing to your Railway backend HTTPS URL.

## API Overview
- `GET /api/health` — DB engine, OAuth & AI provider readiness
- `GET /api/dashboard` — Unified real metrics, streaks, heatmap, charts, achievements
- `POST /api/sync?source=all|github|leetcode&force=true` — Manual sync
- `GET /api/auth/github/login` & `/callback` — GitHub OAuth flow
- `POST /api/account/connect` — Update & verify GitHub / LeetCode usernames
- `GET /api/github/repos`, `/events`, `/prs`, `/git-ops`
- `POST /api/github/repos`, `PATCH /api/github/repos/{name}`, `PUT /api/github/repos/{name}/file` (OAuth + `confirmed: true`)
- `GET /api/leetcode/recommendations`
- `GET/PATCH /api/automation`, `POST /api/automation/run-checks`
- `GET /api/notifications`, `POST /api/notifications/{id}/read`
- `GET /api/ai/insights`, `POST /api/ai/generate`
