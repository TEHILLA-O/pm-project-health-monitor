# ProjectHub

Daily project health monitoring for a studio portfolio. Each run reads the tracker, scores every project, names the bottlenecks, and prepares a health report. Slack, email, and Notion stay as drafts until a person approves them.

Built by Omnific Hand Ltd. The demo studio, Marlow and Pine, is fictional.

## What it does

1. **Project tracker.** Asana, Google Sheets, or the seeded demo.
2. **AI analysis.** Gemini, Groq, or OpenAI write the narrative when a key is set. Otherwise a rules writer restates the same facts.
3. **Risk detection.** Overdue tasks, blocked chains, overloaded owners, and stalled stages, each with the points that moved the score.
4. **Daily health report.** On track, at risk, and off track counts, overall progress, a per project score, and a 14 day trend.

```mermaid
flowchart LR
  tracker[Project tracker] --> analysis[AI analysis]
  analysis --> risk[Risk detection]
  risk --> report[Daily health report]
  report --> draft[Slack, email, or Notion draft]
  draft --> person[Human approval]
```

## Screenshots

![Dashboard with status counts, progress, trend, and the project table](docs/screenshots/dashboard.png)

![Project score with the reasons that lowered it](docs/screenshots/project.png)

![Daily report and a digest waiting for approval](docs/screenshots/report.png)

![The same dashboard on a narrow screen](docs/screenshots/dashboard-mobile.png)

At 390 pixels, before this production pass the dashboard had a live review button and no notice:

![Dashboard before, 390 pixels wide](docs/screenshots/before-390/dashboard.png)

After it, with no environment variables, the demo says it is read only and the review button is off:

![Dashboard after, 390 pixels wide](docs/screenshots/after-390/dashboard.png)

Sign in, once a password is set:

![Sign in at 390 pixels](docs/screenshots/after-390/login-form.png)

Settings after an admin session, including the audit log:

![Settings after sign in, 390 pixels](docs/screenshots/after-390/settings-signed-in.png)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variables are required.

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## How a score is made

Every project starts at 100. The rules subtract:

| Signal | Points |
| --- | --- |
| Overdue task | 3, 6, 10, or 14 by priority, plus 2 per 4 days, capped at 6 extra |
| Blocked task | 8, or 12 on the critical path. An overdue blocked task also takes the base overdue points once. |
| Stalled stage | 10 after 7 quiet days, 12 after 14. A start in the last week clears the stall. |
| Schedule gap | 8 when progress is 15 points behind the calendar, 14 when it is 30 behind. |
| Overloaded owner | 6. The line is 7 open tasks, or 3 high or critical open tasks. |
| Due within 7 days under 75 percent | 6 |

A blocked chain on the critical path is off track even if the score is higher. Otherwise under 52 is off track, under 80 or any critical reason is at risk, and the rest are on track.

Past days use the same rules. A task counts as done only on or after its completion date, and a block counts only on or after `blocked since` when that date exists.

## Environment

All optional. With none set, the demo is read only and uses the in memory store. See `.env.example`.

| Variable | Role |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Neon or Supabase free tier. Narratives, drafts, and the audit log survive a restart. |
| `DATABASE_SSL` | Set to `disable` only for a local database without TLS. |
| `ADMIN_PASSWORD` | One admin password. Protects writes and the settings and automations screens. |
| `AUTH_SECRET` | Signs the session cookie. If empty, a digest of `ADMIN_PASSWORD` is used. |
| `API_KEY` | When set, write routes accept this key or an admin cookie. MCP requires the key. |
| `CORS_ORIGINS` | Comma separated origins allowed to call the API from another site. Empty means same origin only. |
| `SENTRY_DSN` | Optional server error reports. A free Sentry project is enough. |
| `SITE_INDEX` | Set to `no` to keep the site out of search indexes. |
| `APP_BASE_URL` | Public origin. Used for metadata, the sitemap, and the n8n workflow. |
| `AI_PROVIDER` | `gemini`, `groq`, `openai`, or `rules`. Empty uses the first key that is set. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini. Default model is `gemini-2.5-flash`. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq. Default model is `llama-3.3-70b-versatile`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | OpenAI. Default model is `gpt-4o-mini`. |
| `TRACKER` | `mock` (default), `asana`, or `sheets`. |
| `ASANA_ACCESS_TOKEN`, `ASANA_WORKSPACE_GID` | Live Asana projects and tasks. |
| `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SHEETS_RANGE` | Sheet to read. Range defaults to `Sheet1!A1:N`. |
| `GOOGLE_SHEETS_ACCESS_TOKEN` or `GOOGLE_SHEETS_API_KEY` or `GOOGLE_SERVICE_ACCOUNT_EMAIL` plus `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | One way to authorize the sheet. |
| `SLACK_BOT_TOKEN`, `SLACK_CHANNEL_ID` | Used only after a person approves a Slack draft. |
| `GMAIL_ACCESS_TOKEN`, `GMAIL_TO`, `GMAIL_FROM` | Used only after a person approves an email draft. |
| `NOTION_TOKEN`, `NOTION_PARENT_PAGE_ID` | Used only after a person approves a Notion draft. |

## Production checklist

Use free tiers only. None of these accounts need a card if you stay on the free plan.

1. Deploy the Next.js app (Vercel hobby, or any host that runs Node 20). Set `APP_BASE_URL` to the public https origin.
2. Create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com). Put the connection string in `DATABASE_URL`. Run `npm run db:migrate` and `npm run db:seed`. Health should report storage `live`.
3. Set `ADMIN_PASSWORD` and, preferably, a long random `AUTH_SECRET`. Sign in at `/login`. Settings and automations then require that session.
4. Set `API_KEY` before exposing write routes or MCP to n8n or another server. Put the same value in n8n as `API_KEY`.
5. Set `CORS_ORIGINS` only if a browser on another origin must call the API. Leave it empty for same origin use.
6. Optional: a free Gemini or Groq key for narratives, a free Sentry project for `SENTRY_DSN`, and `SITE_INDEX=no` if the host should not be indexed.
7. Confirm `GET /api/health` and that `npm run audit`, lint, typecheck, test, and build are green. The demo still runs if you skip every variable.

`GET /api/health` reports each integration as `live`, `demo`, `off`, or `error`. It never includes secret values.

### Sheet columns

`Project`, `Client`, `Owner`, `Stage`, `Task`, `Assignee`, `Status`, `Priority`, `Due`, `Start`, `Critical`, `Blocked by`, `Completed`, `Blocked since`.

Status is `todo`, `in progress`, `blocked`, or `done`. Dates are `YYYY-MM-DD`. `Blocked by` is a task name in the same project. `Critical` is `yes` or blank.

### Asana tags

`blocked`, `in progress`, `high`, `medium`, `low`, `critical`. A critical tag also marks the critical path. Sections become stages.

## API

`GET /api` lists the routes. Reads stay open so the portfolio can be browsed. Writes return 403 until `ADMIN_PASSWORD` or `API_KEY` is set. With a password, browser writes need the signed httpOnly session. With an API key, send `Authorization: Bearer` or `x-api-key`. MCP requires the key when it is set. The main routes:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Which integrations are live and which are still the demo |
| GET | `/api/projects` | Scores for the portfolio |
| GET | `/api/projects/:id` | One project, reasons, and tasks |
| GET | `/api/tasks?filter=overdue` | `overdue`, `blocked`, `open`, or all |
| POST | `/api/analysis/run` | Run the review. Body may set `createDraft` and `channel`. Never sends. |
| GET | `/api/reports` | 14 daily summaries |
| GET | `/api/reports/latest` | Today |
| GET | `/api/trend` | Score for each of the last 14 days |
| GET | `/api/bottlenecks` | Chains, stalls, and load |
| GET, POST | `/api/drafts` | List or create a pending draft |
| POST | `/api/drafts/:id/approve` | Send only if that channel has credentials |
| POST | `/api/drafts/:id/discard` | Drop the draft |
| POST | `/api/assistant` | `{ "question": "..." }` |
| POST | `/api/mcp` | Stateless MCP endpoint |

## MCP

`POST /api/mcp` accepts a single JSON RPC message.

Tools: `list_projects`, `get_project_health`, `list_bottlenecks`, `run_daily_review`, `create_digest_draft`.

`run_daily_review` can create a draft. It cannot approve or send one.

## n8n

Import [`n8n/workflow.json`](n8n/workflow.json). It runs every morning at 08:00, and it also listens on a webhook. Both paths call `POST /api/analysis/run` with a Slack draft request and send `x-api-key` from the n8n `API_KEY` variable. Set `APP_BASE_URL`. The workflow does not talk to Slack. If the app has no `API_KEY` and no admin password, that call is refused because the demo is read only.

## Case study

Marlow and Pine is a fictional London studio. The demo opens on 10 projects. The rules, which do not change with the calendar because every date is an offset from today, score that portfolio as follows.

* Health score **77**. Overall progress **46 percent**. Progress is work finished. Health is the risk score.
* **5** on track, **3** at risk, **2** off track.
* **10** overdue tasks and **5** bottlenecks.
* The rebuilt trend is **14 points lower** than the day two weeks earlier.

**CRM Integration** for Fieldnote Legal is off track at 24. Contact sync is blocked, matter sync depends on it, and both sit on the critical path. Notes sync is overdue and waiting. The build stage has had no completion for 30 days. The next step is to clear the blocked work before adding anything new.

**Data Migration** for the in house ledger is off track at 40. Trial load is blocked on the critical path, reconciliation depends on it, and the project is due inside a week at 43 percent. Amira Shah, the delivery lead, holds 7 open tasks, 3 of them high, so the migration, the portal, and partner onboarding all carry a load penalty.

**Product Enhancements** is at risk at 68 because the design stage has been quiet for 16 days. **Mobile App Launch** is at risk at 74: device lab and the beta script are overdue, and progress is behind the calendar. **Partner Onboarding** is at risk at 68 because access setup is overdue and the schedule gap is wide.

Website Redesign, the Lumen Tea campaign, Security and Compliance, the brand film, and the team handbook stay on track. The website still carries one low overdue task, footer legal links, which costs 3 points and does not change the band. That is the point of showing the reason next to the score.

This is a demonstration with seeded projects. It is not a record of a real client, and the trend is not telemetry collected from a previous deployment.

## Credits

Interface motion follows Emil Kowalski's design engineering notes, MIT, https://github.com/emilkowalski/skills.

## Limits

See [FAILURES.md](FAILURES.md).
