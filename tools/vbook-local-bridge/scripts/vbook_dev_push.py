#!/usr/bin/env python3
"""CLI helper for vBook Developer Server (/connect, /extension/test, /build, /install)."""

from __future__ import annotations

import argparse
import base64
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


ROOT_DIR = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT_DIR / "extension"


def _load_extension_bundle(ext_dir: Path) -> dict[str, Any]:
    plugin_path = ext_dir / "plugin.json"
    if not plugin_path.is_file():
        raise FileNotFoundError(f"Missing {plugin_path}")
    plugin_str = plugin_path.read_text(encoding="utf-8")

    src_map: dict[str, str] = {}
    src_dir = ext_dir / "src"
    for p in sorted(src_dir.iterdir()):
        if p.is_file() and p.suffix == ".js":
            src_map[p.name] = p.read_text(encoding="utf-8")

    icon_b64 = ""
    icon_path = ext_dir / "icon.png"
    if icon_path.is_file():
        icon_b64 = base64.b64encode(icon_path.read_bytes()).decode("ascii")

    # vBook Developer Server requires plugin, icon, src, and input fields as strings.
    return {
        "plugin": plugin_str,
        "icon": icon_b64,
        "src": json.dumps(src_map, ensure_ascii=False),
    }


def _http_request(url: str, method: str = "GET", payload: dict[str, Any] | None = None, timeout: int = 30) -> tuple[int, str]:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url=url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace") if exc.fp else ""
        return exc.code, body


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Push/test extension via vBook Developer Server")
    parser.add_argument("--dev-url", required=True, help="vBook Developer Server URL (e.g. http://127.0.0.1:8080)")
    parser.add_argument("--ext-dir", default=str(EXT_DIR), help="Extension source directory")
    parser.add_argument("--timeout", type=int, default=30, help="HTTP timeout in seconds")

    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("connect", help="GET /connect")

    p_test = sub.add_parser("test", help="POST /extension/test")
    p_test.add_argument("script", help="Script filename inside src/ (e.g. translate.js)")
    p_test.add_argument("--args", default="[]", help="JSON array string of arguments passed to execute()")

    sub.add_parser("build", help="POST /extension/build")
    sub.add_parser("install", help="POST /extension/install")

    args = parser.parse_args(argv)
    dev_url = args.dev_url.rstrip("/")
    ext_dir = Path(args.ext_dir).resolve()

    if args.command == "connect":
        status, body = _http_request(f"{dev_url}/connect", method="GET", timeout=args.timeout)
        print(f"HTTP {status}\n{body}")
        return 0 if 200 <= status < 300 else 1

    bundle = _load_extension_bundle(ext_dir)

    if args.command == "test":
        parsed_args = json.loads(args.args)
        if not isinstance(parsed_args, list):
            print("ERROR: --args must be a JSON array string", file=sys.stderr)
            return 2
        payload = {
            **bundle,
            "input": json.dumps({"script": str(args.script), "vararg": parsed_args}, ensure_ascii=False),
        }
        status, body = _http_request(f"{dev_url}/extension/test", method="POST", payload=payload, timeout=args.timeout)
        print(f"HTTP {status}\n{body}")
        return 0 if 200 <= status < 300 else 1

    if args.command == "build":
        status, body = _http_request(f"{dev_url}/extension/build", method="POST", payload=bundle, timeout=args.timeout)
        print(f"HTTP {status}\n{body}")
        return 0 if 200 <= status < 300 else 1

    if args.command == "install":
        status, body = _http_request(f"{dev_url}/extension/install", method="POST", payload=bundle, timeout=args.timeout)
        print(f"HTTP {status}\n{body}")
        return 0 if 200 <= status < 300 else 1

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
