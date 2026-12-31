#!/usr/bin/env python3
"""Antigravity SessionStart hook: atomically sync LS address & CSRF token to Bridge env file."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path


DEFAULT_TARGETS = [
    Path.home() / "vbook-server" / "vbook-local-bridge" / "data" / "antigravity_env.json",
    Path("/data/user/0/com.agy/files/workspace/one/vbook-local-bridge/data/antigravity_env.json"),
]


def _write_atomic(target: Path, payload: dict[str, str]) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = target.with_suffix(target.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    os.chmod(tmp_path, 0o600)
    os.replace(tmp_path, target)


def main(argv: list[str] | None = None) -> int:
    ls_address = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
    csrf_token = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
    if ls_address and csrf_token:
        payload = {"ls_address": ls_address, "csrf_token": csrf_token}
        args = argv if argv is not None else sys.argv[1:]
        targets = [Path(a).expanduser() for a in args] if args else DEFAULT_TARGETS
        for target in targets:
            try:
                # Only auto-write targets whose bridge directory already exists (unless explicitly passed)
                if args or target.parent.parent.is_dir():
                    _write_atomic(target, payload)
            except OSError:
                pass
    # Always return valid empty JSON so SessionStart hook never disrupts Antigravity
    sys.stdout.write("{}\n")
    sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
