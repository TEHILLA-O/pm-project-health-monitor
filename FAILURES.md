# Known limits

These are limits of this build, not stories about outages.

## Demo data is a reconstruction

Marlow and Pine is fictional. Task dates are offsets from the report day, so the same risks appear whenever you open the app. The 14 day trend replays the rules against those dates. It is not a stored audit log. A task with no "blocked since" date is treated as blocked on earlier days too, which is how Asana imports behave, because Asana does not tell us when the block started.

## Memory resets

Narratives and drafts live in the server process. A new deploy or a cold start clears them. The seeded scores come back. Approved drafts do not.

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

## No accounts

There is no login, no tenant separation, and no signature check on the API or the MCP endpoint. Do not point this at a private tracker on a public URL without your own protection.

## MCP is a small subset

`/api/mcp` speaks JSON RPC for initialize, tools/list, and tools/call. It does not stream, and it does not send messages. Approving a draft is only on the HTTP routes, where a person clicks.

## Logs you cannot get here

Host access logs, PHP logs, and website backups are outside this app. The health report is computed from the tracker rows it can read.
