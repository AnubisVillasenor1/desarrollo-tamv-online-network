# TAMV Community Forum — moderation and permissions contract

## Permission model

- Public visitors can read only topics and replies whose `moderation_status` is `visible`.
- Authenticated users can create topics and replies; existing per-account rate limits remain enforced.
- Replies are accepted only when the parent topic is visible and open.
- Only users with the server-side roles `admin`, `editor`, or `reviewer` can read the moderation queue or change moderation state.
- The moderation endpoint checks same-origin requests for writes, validates identifiers and allowed state transitions, requires a reason, and writes the state change and audit event in the same PostgreSQL transaction.
- Moderation states are `visible`, `hidden`, and `removed`. Topic participation state is independently `open` or `locked`.
- A moderation action is not a legal judgment or a claim that the underlying statement is false. It is a platform visibility/participation decision with a recorded reason.

## Migration 0016

`0016_community_forum_moderation.sql` adds visibility state and moderator metadata to existing forum topics/replies, indexes public listings, and creates `public.forum_moderation_events`. Existing rows receive the default `visible` state; no message content is rewritten or deleted.

The migration is **prepared but not confirmed applied**. Before applying:

1. Take and verify a recoverable database backup.
2. Run `pnpm db:preflight -- --strict` against the intended database.
3. Run `pnpm db:migrate:plan` and inspect the target identity, applied files, pending files, and digest.
4. Check for historical name/hash conflicts in `public.tamv_schema_migrations`.
5. Apply only with the exact fresh digest using `pnpm db:migrate:apply --plan-digest DIGEST_DEL_PLAN`.
6. Repeat preflight and the migration plan; preserve output with the database identity and commit SHA.
7. Deploy the code only after the migration is confirmed applied, then run authenticated and unauthenticated HTTP smoke tests.

Do not run production migration commands from application startup or CI. No database mutation is claimed by this repository change alone.

## Policy, rules and categories

`lib/forum/policy.ts` is the single source for categories, published rules, report reasons, limits and attachment rules. The API validation, the board, the moderation console and `/foro/reglas` all read it. `tests/forum-policy.test.mjs` checks that the category ids and attachment types match the database constraints.

The rules page (`/foro/reglas`) publishes the norms, starter topics per category, how to report, the moderation states and the attachment policy.

## Reports

Migration `0020_forum_reports.sql` adds `public.forum_reports`.

- Any authenticated user can report a visible topic or reply, except their own content. Reports are capped at 10 per user per hour, and only one open report per user and target is allowed.
- A report never changes content. Moderators (`admin`, `editor`, `reviewer`) see the queue at `GET /api/forum/reports`. The reporter's identity is not returned.
- `PATCH /api/forum/reports/:id` with `action: "dismiss"` closes one report. With `action: "hide"`, the content is hidden, every open report on it is closed, and a `hidden` event is written to `forum_moderation_events`, all in one transaction. Hiding requires a justification of at least 10 characters.

## Attachments

Migration `0021_forum_attachments.sql` adds `public.forum_attachments`, with the file bytes in `bytea`.

- Files are sent inside the JSON body of a topic or reply creation, as base64. Limits: 2 files per post, 1.5 MiB per file, 3 MiB per post. The JSON body cap is 4.4 MB, below the 4.5 MB platform limit for Vercel Functions.
- Allowed types: PNG, JPEG, WEBP, PDF, plain text and Markdown. The server detects the real type from the bytes and rejects a mismatch, a NUL byte in text, or invalid UTF-8.
- Files are stored in the same transaction as their post. If the post fails, nothing is stored.
- `GET /api/forum/attachments/:id` serves the bytes only while the topic, and the reply if there is one, are visible. It forces a download (`Content-Disposition: attachment`), sends `nosniff`, and sets a sandbox CSP. Responses are cached for 5 minutes, so a file hidden by a moderator may remain cached for up to that time.
- Public listings return metadata only, never the bytes.

## Community features (migration 0031)

Trust levels, post kinds, edit history, polls, events, follows, bookmarks and temporary silences are described in `docs/community/foro-tamv.md`. Migration `0031_forum_community_features.sql` must be applied before deploying that code.

## Migration state

Migrations `0020` and `0021` are prepared in the repository and **not applied** to any database. Apply them with the same procedure as migration 0016 above.

## Known limitations

- The moderation console lists topic moderation and reply moderation, and the report queue. A reply can be hidden from its report or from the reply review.
- Attachments are not virus-scanned. Content checks reject mismatched files, but they do not inspect the content of PDFs or images for malicious payloads.
- Attachments are public like the rest of the forum. Users are told not to upload personal or sensitive data.
- Audit records capture actor, entity, transition, reason and timestamp. They do not copy message bodies or credentials.
- Hiding a topic also prevents public access to its replies through the replies endpoint. A hidden reply is excluded from public reply listings and counts.
