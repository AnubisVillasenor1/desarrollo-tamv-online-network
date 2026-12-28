# FIND SKILLS Ω 8.0 — TAMV Autonomous Skill Discovery & Security Intelligence

A Python standard-library package for candidate discovery, non-executing static inspection, SHA-256 inventory, risk reporting and CROWN-governed local installation/update.

## Contents

- scripts/audit_skill.py: skill structure validation, bounded static security checks, per-file SHA-256 and inventory digest.
- scripts/discover_skills.py: invokes an already-installed Skills CLI with fixed arguments; returns untrusted search output and never installs.
- scripts/install_skill.py: local-only installer with action-bound HMAC approval, source re-audit, staged copy, digest verification and rollback.
- policies/crown.json: default-deny rules and limits.
- references/risk-model.md: risk levels and false-positive/false-negative boundaries.
- tests/test_audit.py: auditor, discovery, signature, install-denial and tamper/path tests.

## Audit

~~~sh
python tools/find-skills-omega/scripts/audit_skill.py /path/to/skill --json audit.json
python -m unittest discover -s tools/find-skills-omega/tests -v
~~~

A report records file paths, sizes, hashes, structural errors, security findings and an inventory digest. No code is imported or executed from the audited skill. Symlinks are flagged and never followed. File count, file size and total scanned bytes are bounded.

Risk levels are heuristic. A finding-free result is not a security guarantee. Review source provenance, dependency behavior, external network access, permissions and runtime sandboxing independently.

## Discovery

~~~sh
python tools/find-skills-omega/scripts/discover_skills.py "browser testing" --owner vercel-labs
~~~

The Skills CLI must already be installed and resolvable as the local executable named skills (or explicitly named with --cli). The script does not use npx, download a CLI, or install a skill. Search output is untrusted; audit source contents before any recommendation.

## Governed install/update

The installer copies only a local skill directory. It refuses remote URLs, paths outside the repository's skills folders, symlinks, HIGH/CRITICAL findings, mismatched action/target, expired approvals, invalid HMACs and staged digest changes. It rechecks the install/update state after staging and refuses package manifests whose declared entrypoints are missing or excluded from the audited copy; runtime `dependencies` are rejected because this installer does not install packages. It never calls npx or a package manager. Backup cleanup failures are returned explicitly as `backupCleanupPending` after a successful replacement.

Create the approval envelope out of band using the CROWN approval service. Its HMAC-SHA256 signature covers the canonical JSON payload excluding the signature field. Set TAMV_CROWN_SKILL_APPROVAL_SECRET in the protected process environment. A user-supplied JSON approval without a valid HMAC is not authorization.

## Operational limitations

- Discovery requires an installed Skills CLI and whatever network access the CLI itself needs.
- Static scanning cannot prove code safety, inspect remote dependencies fully, or detect every obfuscation.
- Installation approval authenticates the signed envelope against a shared secret; production should source the key from a managed secret store and record approval issuance in CROWN.
- The BookPI sink and federated registry are not connected by this package yet. A local JSON report is not presented as durable BookPI evidence.
- No remote skill is downloaded, executed, installed or updated by the test suite.
