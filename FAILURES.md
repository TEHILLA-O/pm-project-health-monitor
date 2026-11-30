# Known limits

These are limits of this build, not stories about outages.

## Demo data is a reconstruction

Marlow and Pine is fictional. Task dates are offsets from the report day, so the same risks appear whenever you open the app. The 14 day trend replays the rules against those dates. It is not a stored audit log. A task with no "blocked since" date is treated as blocked on earlier days too, which is how Asana imports behave, because Asana does not tell us when the block started.

## Persistence is optional

With `DATABASE_URL` unset, narratives, drafts, and the audit log live in the server process. A new deploy or a cold start clears them. The seeded scores come back. Approved drafts do not. Settings says so.

With `DATABASE_URL` set, those three things are stored in Postgres and survive a restart. The portfolio itself is still computed from the tracker on each request. It is not a database of projects. Neon and Supabase free databases can sleep, so the first request after idle time can be slow, and a free project can be paused by the vendor. Run `npm run db:migrate` before the app expects the tables. The seed script only writes an audit row. It does not copy the demo projects into Postgres.

## The score is a heuristic

Points for overdue work, blocked tasks, stalled stages, schedule gap, owner load, and a close due date are fixed weights. They explain a status. They do not predict a finish date, and they are not a trained model.

## Tracker mapping is lossy

Asana sections become stages. Tags named high, medium, low, or critical become priority. A critical tag also marks the critical path. Custom fields are ignored. The reader stops after 12 projects.

Google Sheets needs the columns described in the README. The project due date is the latest task due date in that project. There is no service account file upload in the interface. Put the key in the environment.

If `TRACKER` is `asana` or `sheets` and the call fails, the screen shows the error. It does not silently swap in the demo.

## Delivery is approval only, and only as good as the token

Running a review can create a draft. It never sends. Approve sends only when Slack, Gmail, or Notion credentials are present. Otherwise the draft is marked approved and held. There is no retry queue. A failed send stays failed until you prepare a new draft.

Gmail send uses an access token for the signed in mailbox. This app does not refresh that token.

## The model can be skipped

With no key, or when a reply fails the schema, the rules narrative is used and the report says so. The rules text only restates the scored facts. The model is instructed to do the same, and hyphen characters are stripped from its prose, which can make a word look slightly odd.

## One admin, and reads stay public

There is a single admin role, checked with `ADMIN_PASSWORD` and a signed httpOnly cookie. There are no other roles, no magic link, no password reset, and no tenant separation. When the password is unset, the demo is read only and the screens say so. When `API_KEY` is set, write routes accept that key or the admin cookie, and MCP accepts only the key.

Portfolio, report, task, and draft reads stay open even after sign in is turned on. Do not point a private tracker at a public URL unless the host itself is private. `SITE_INDEX=no` only asks crawlers to stay away. It is not access control.

The rate limit is an in memory token bucket in each server instance. It is not shared across instances, and a restart clears it. About 60 reads a minute, 10 writes a minute, and 5 login attempts per 15 minutes, per address.

CORS is off unless `CORS_ORIGINS` lists the calling origin. There is no file upload. A multipart body is rejected, and JSON bodies over 64KB are rejected. Error JSON is a short message. Stack traces stay on the server. `SENTRY_DSN` sends that server error to Sentry. There is no browser SDK and no performance tracing. The audit log records sign in, reviews, and draft decisions. Without Postgres it disappears on restart.

## MCP is a small subset

`/api/mcp` speaks JSON RPC for initialize, tools/list, and tools/call. It does not stream, and it does not send messages. Approving a draft is only on the HTTP routes, where a person clicks. When `API_KEY` is set, the endpoint refuses calls that do not send it.

## Logs you cannot get here

Host access logs, PHP logs, and website backups are outside this app. The health report is computed from the tracker rows it can read. Server logs are JSON lines on stdout. They are only as durable as the host that keeps them.

Outbound tracker and model calls retry once on a network failure or a 5xx, with a timeout. Slack, Gmail, and Notion sends are not retried, because a retry could deliver the same approved message twice. A failed send stays failed until you prepare a new draft. Gmail still does not refresh its access token.

Security headers and a content security policy are set. Styles allow inline CSS because Tailwind emits it. Scripts require a nonce. That is not a penetration test, and `npm audit` only covers known package advisories.
