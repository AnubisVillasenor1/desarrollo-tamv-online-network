# Figshare private API bridge

**Implementation state:** code added on `feat/figshare-private-bridge-2026-12-16`; Vercel secret and live provider access are not verified.

The main TAMV Next.js app has public Figshare metadata search already. This bridge adds a separate, server-only authenticated account surface:

- `GET /api/integrations/figshare/status`
- `GET /api/integrations/figshare/articles?page=1&pageSize=20`
- `GET /api/integrations/figshare/articles/:id`
- `POST /api/integrations/figshare/drafts`

All routes require a logged-in TAMV administrator. Mutations require a same-origin request and a stricter rate limit. Private account responses are never intended for anonymous clients. Errors from Figshare are redacted to stable error codes.

The draft route creates a private metadata draft only. It does not upload files, publish records, claim that a DOI exists, or modify existing published items. File upload should be a separate implementation because Figshare uses an upload initiation/chunk protocol and large-file constraints; do not stream arbitrary client files through a serverless route without a bounded resumable design.

## Environment

- `FIGSHARE_API_TOKEN`: server-only encrypted/sensitive Vercel variable; never use `NEXT_PUBLIC_*`.
- `FIGSHARE_API_BASE_URL`: optional HTTPS URL under the official `figshare.com` host family; defaults to `https://api.figshare.com/v2`.

A non-empty token is only configuration evidence. Confirm live authorization with the private articles endpoint. The Figshare token is separate from the TAMV user session; the application still requires an authenticated administrator.

## Research workflow

1. Search public metadata through the existing research search route.
2. Validate DOI, title, authors, year, source URL and licensing.
3. Prepare an approved corpus release and preserve a source hash/provenance record.
4. Create a private Figshare draft from curated metadata.
5. Upload only files whose rights and access terms have been checked.
6. Publish manually after review and record the resulting DOI/version in the evidence ledger.

Do not equate public metadata search, private account access, a draft, an uploaded file, a DOI, or peer review; they are different states.
