# FIND SKILLS Ω — static risk model

## Levels

- LOW: no policy-triggering pattern found within the scanned files and configured limits. This is not a claim of safety.
- MODERATE: behavior needs explicit review, such as generic subprocess usage, environment/credential access, or instruction text attempting to override trusted governance.
- HIGH: a likely dangerous operation, credential-bearing file, privilege escalation or unsafe installation pattern. Installation is blocked.
- CRITICAL: strong evidence of remote command piping, embedded credential material, destructive system command pattern or policy bypass. Installation is blocked.

## Evidence rules

1. Findings include a stable rule ID, relative path, line and a short redacted reason. They never contain the matched secret value.
2. Every regular file that fits the limits is hashed with SHA-256. The sorted inventory of path, byte size and file hash has its own SHA-256 digest.
3. Symlinks are reported and never followed. Oversized files and file-count limits are findings because coverage is incomplete.
4. Skill metadata is parsed conservatively from YAML front matter without importing a YAML package. This is a structural check, not a full YAML specification validator.
5. Scan scope is local files only. Remote references, package install scripts and transitive dependencies require separate source review.

## Known limitations

Static regular expressions have both false positives and false negatives. Obfuscated code, generated artifacts, Unicode tricks, dynamic imports, indirect network calls and runtime-loaded payloads can evade inspection. Conversely, documentation and tests may mention risky patterns without executing them. Findings require context-aware review.

A successful audit means only that the configured checks completed and no blocking pattern was observed; it does not imply sandbox isolation, publisher trust, or runtime safety.
