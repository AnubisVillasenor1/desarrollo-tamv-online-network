#!/usr/bin/env python3
"""Search via an already-installed Skills CLI; never installs the CLI or a candidate."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

OWNER_PATTERN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38}[A-Za-z0-9])?$")
ANSI_ESCAPE = re.compile(r"\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])")
MAX_OUTPUT = 20_000


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query", help="Capability keywords; search output is untrusted.")
    parser.add_argument("--owner")
    parser.add_argument("--cli", default="skills", help="Path/name of an already-installed Skills CLI executable.")
    parser.add_argument("--timeout", type=int, default=30)
    parser.add_argument("--json", type=Path, dest="json_path")
    args = parser.parse_args(argv)

    query = args.query.strip()
    if not query or len(query) > 500:
        print(json.dumps({"status": "DENY", "errorCode": "INVALID_QUERY"}), file=sys.stderr)
        return 2
    if args.owner and not OWNER_PATTERN.fullmatch(args.owner):
        print(json.dumps({"status": "DENY", "errorCode": "INVALID_OWNER"}), file=sys.stderr)
        return 2
    if args.timeout < 1 or args.timeout > 60:
        print(json.dumps({"status": "DENY", "errorCode": "INVALID_TIMEOUT"}), file=sys.stderr)
        return 2

    executable = shutil.which(args.cli)
    if not executable:
        print(json.dumps({
            "schema": "tamv.find-skills.discovery.v1",
            "status": "BLOCKED",
            "errorCode": "SKILLS_CLI_UNAVAILABLE",
            "cli": args.cli,
            "installationPerformed": False,
        }, ensure_ascii=False), file=sys.stderr)
        return 2

    command = [executable, "find", query]
    if args.owner:
        command.extend(["--owner", args.owner])
    env = {}
    for key in ("PATH", "HOME", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "SYSTEMROOT", "LANG", "LC_ALL", "TZ"):
        if os.environ.get(key):
            env[key] = os.environ[key]
    try:
        result = subprocess.run(command, capture_output=True, text=True, timeout=args.timeout, check=False, shell=False, env=env)
    except subprocess.TimeoutExpired:
        payload = {"schema": "tamv.find-skills.discovery.v1", "status": "BLOCKED", "errorCode": "SKILLS_SEARCH_TIMEOUT", "installationPerformed": False}
        print(json.dumps(payload, ensure_ascii=False), file=sys.stderr)
        return 2
    except OSError:
        payload = {"schema": "tamv.find-skills.discovery.v1", "status": "BLOCKED", "errorCode": "SKILLS_SEARCH_EXECUTION_FAILED", "installationPerformed": False}
        print(json.dumps(payload, ensure_ascii=False), file=sys.stderr)
        return 2

    stdout = ANSI_ESCAPE.sub("", result.stdout or "")[:MAX_OUTPUT]
    # Raw stderr is deliberately not returned: CLIs can print headers, tokens or environment data.
    payload = {
        "schema": "tamv.find-skills.discovery.v1",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "status": "UNTRUSTED_RESULTS_REQUIRING_AUDIT" if result.returncode == 0 else "SEARCH_FAILED",
        "query": query,
        "ownerFilter": args.owner,
        "cli": Path(executable).name,
        "exitCode": result.returncode,
        "resultsText": stdout,
        "resultsAreUntrusted": True,
        "installationPerformed": False,
        "errorCode": None if result.returncode == 0 else "SKILLS_SEARCH_NONZERO_EXIT",
    }
    encoded = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    if args.json_path:
        try:
            args.json_path.parent.mkdir(parents=True, exist_ok=True)
            args.json_path.write_text(encoded, encoding="utf-8")
        except OSError:
            print("DISCOVERY_REPORT_WRITE_FAILED", file=sys.stderr)
            return 3
    else:
        print(encoded, end="")
    return 0 if result.returncode == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
