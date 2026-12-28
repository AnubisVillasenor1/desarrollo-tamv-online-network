# Deploy to Vercel Ω 5.0 — CROWN preflight

This package is a preflight and policy gate, not a deployment runner. It does not execute vercel deploy or git push, create a Vercel project or modify environment variables.

## Checks

- Inspect root directory and package.json.
- Verify .vercel/project.json is valid and optionally matches an expected project ID.
- Scan working files (excluding build/vendor directories) for credential patterns without displaying secret values.
- Flag sensitive credential files such as .env.local, .npmrc, .netrc, private-key files and Vercel auth files.
- Block deploy mode if secrets are found, project linkage is missing/mismatched, Git state cannot be verified, a dirty diff lacks explicit review intent, push authorization is absent, or production authorization is absent.
- Produce a sanitized JSON report with rule IDs and SHA-256 fingerprints, never matched secret content.

## Usage

~~~sh
python tools/vercel-crown-skill/scripts/preflight.py --path /path/to/project --mode audit
python tools/vercel-crown-skill/scripts/preflight.py --path /path/to/project --mode deploy --expected-project prj_REPLACE --authorize-push --authorize-production
# Only after reviewing the exact dirty diff:
python tools/vercel-crown-skill/scripts/preflight.py --path /path/to/project --mode deploy --expected-project prj_REPLACE --authorize-push --authorize-production --authorize-reviewed-diff
python -m unittest discover -s tools/vercel-crown-skill/tests -v
~~~

The authorization flags are explicit operator intent for preflight only, not cryptographically authenticated approval. `--authorize-reviewed-diff` does not prove that a reviewer examined the exact diff; retain independent review evidence and require provider-side branch protections. The script never deploys. Real production promotion must also be protected by Vercel/GitHub permissions, required reviews and the production deployment workflow.

## Secret handling

- Never print or persist matched contents; only record relative path, line, rule and a one-way SHA-256 fingerprint.
- Never read .vercel/auth.json content into a report.
- .env.example is permitted only when values are empty or obvious placeholders. Real credentials there still block release.
- A clean local scan is not proof that Git history, Vercel environment variables or remote CI logs contain no secrets; use provider secret scanning and history scanning as separate controls.
