#!/usr/bin/env python3
"""Validate and package extension/ into dist/plugin.zip."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT_DIR / "extension"
DIST_ZIP = ROOT_DIR / "dist" / "plugin.zip"
LOAD_RE = re.compile(r"""^\s*load\(\s*['"]([^'"]+)['"]\s*\)\s*;?\s*$""", re.MULTILINE)


def validate_plugin_json(ext_dir: Path) -> dict:
    manifest_path = ext_dir / "plugin.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"Missing {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))

    meta = data.get("metadata") or {}
    if meta.get("type") != "translate":
        raise ValueError(f"metadata.type must be 'translate', got {meta.get('type')!r}")
    if not isinstance(meta.get("version"), int) or isinstance(meta.get("version"), bool):
        raise ValueError(f"metadata.version must be an integer, got {meta.get('version')!r}")
    if meta.get("regexp") != "":
        raise ValueError(f"metadata.regexp must be '', got {meta.get('regexp')!r}")

    cfg = data.get("config") or {}
    for int_key in ("max_line", "max_length"):
        val = cfg.get(int_key)
        if not isinstance(val, int) or isinstance(val, bool):
            raise ValueError(f"config.{int_key} must be a bare integer, got {val!r}")
    if not isinstance(cfg.get("support_auto_detect"), bool):
        raise ValueError(
            f"config.support_auto_detect must be a bare boolean, got {cfg.get('support_auto_detect')!r}"
        )

    scripts = data.get("script") or {}
    for req in ("language", "translate"):
        if req not in scripts:
            raise ValueError(f"script.{req} is required")

    src_dir = ext_dir / "src"
    for role, fname in scripts.items():
        fpath = src_dir / fname
        if not fpath.is_file():
            raise FileNotFoundError(f"script.{role} points to missing file: {fpath}")

    icon_path = ext_dir / "icon.png"
    if icon_path.exists():
        raw = icon_path.read_bytes()
        if len(raw) < 24 or raw[:8] != b"\x89PNG\r\n\x1a\n":
            raise ValueError(f"{icon_path} is not a valid PNG file")
        if len(raw) > 5 * 1024 * 1024:
            raise ValueError(f"{icon_path} exceeds 5 MB limit")

    return data


def expand_loads(src_dir: Path, js_path: Path) -> str:
    content = js_path.read_text(encoding="utf-8")

    def _replace(match: re.Match[str]) -> str:
        inc_name = match.group(1)
        inc_path = src_dir / inc_name
        if not inc_path.is_file():
            raise FileNotFoundError(f"{js_path.name} loads missing file: {inc_name}")
        inc_text = inc_path.read_text(encoding="utf-8")
        if LOAD_RE.search(inc_text):
            raise ValueError(f"Nested load() detected inside {inc_name} (unsupported by vBook)")
        return inc_text

    return LOAD_RE.sub(_replace, content)


def check_js_syntax(ext_dir: Path) -> int:
    node = shutil.which("node")
    src_dir = ext_dir / "src"
    js_files = sorted(p for p in src_dir.iterdir() if p.is_file() and p.suffix == ".js")
    if not js_files:
        raise ValueError(f"No .js files found in {src_dir}")

    if not node:
        print("WARN: node not found; skipping JS syntax check.", file=sys.stderr)
        return len(js_files)

    with tempfile.TemporaryDirectory(prefix="vbook_js_check_") as tmpdir:
        tmp = Path(tmpdir)
        for jf in js_files:
            expanded = expand_loads(src_dir, jf)
            out_file = tmp / jf.name
            out_file.write_text(expanded, encoding="utf-8")
            proc = subprocess.run(
                [node, "--check", str(out_file)],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode != 0:
                raise RuntimeError(
                    f"JS syntax check failed for {jf.name}:\n{proc.stderr or proc.stdout}"
                )
    return len(js_files)


def build_zip(ext_dir: Path, out_zip: Path) -> list[str]:
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    added: list[str] = []
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(ext_dir / "plugin.json", arcname="plugin.json")
        added.append("plugin.json")

        icon_path = ext_dir / "icon.png"
        if icon_path.is_file():
            zf.write(icon_path, arcname="icon.png")
            added.append("icon.png")

        src_dir = ext_dir / "src"
        for p in sorted(src_dir.iterdir()):
            if p.is_file() and p.suffix == ".js":
                arc = f"src/{p.name}"
                zf.write(p, arcname=arc)
                added.append(arc)

    # Verify flat archive structure
    with zipfile.ZipFile(out_zip, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupt ZIP entry: {bad}")
        names = zf.namelist()
        if "plugin.json" not in names:
            raise RuntimeError("ZIP missing root plugin.json")
    return added


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build and validate vBook plugin.zip")
    parser.add_argument("--ext-dir", default=str(EXT_DIR), help="Extension source directory")
    parser.add_argument("--out", default=str(DIST_ZIP), help="Output plugin.zip path")
    args = parser.parse_args(argv)

    ext_dir = Path(args.ext_dir).resolve()
    out_zip = Path(args.out).resolve()

    manifest = validate_plugin_json(ext_dir)
    js_count = check_js_syntax(ext_dir)
    entries = build_zip(ext_dir, out_zip)
    size_bytes = out_zip.stat().st_size

    print(
        f"Built {out_zip} ({size_bytes} bytes) | "
        f"name={manifest['metadata']['name']} v{manifest['metadata']['version']} | "
        f"checked_js={js_count} | entries={len(entries)}"
    )
    for name in entries:
        print(f"  - {name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
