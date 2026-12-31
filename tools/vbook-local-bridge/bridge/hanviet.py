"""Local Sino-Vietnamese (Hán–Việt) dictionary lookup and fast leftover Han repair."""

from __future__ import annotations

import gzip
import json
import re
import threading
from pathlib import Path
from typing import Any


HAN_RUN_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]+")
HAN_CHAR_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")
DEFAULT_DICT_PATH = Path(__file__).resolve().parent / "data" / "hanviet.json.gz"

# Tiny fallback in case compressed dictionary file is missing in minimal test setups
_FALLBACK_DICT: dict[str, str] = {
    "天": "thiên",
    "地": "địa",
    "人": "nhân",
    "道": "đạo",
    "剑": "kiếm",
    "门": "môn",
    "山": "sơn",
    "水": "thủy",
    "火": "hỏa",
    "风": "phong",
    "灵": "linh",
    "气": "khí",
    "筑": "trúc",
    "基": "cơ",
    "期": "kỳ",
    "丹": "đan",
    "药": "dược",
    "师": "sư",
    "兄": "huynh",
    "妹": "muội",
    "宗": "tông",
    "韩": "hàn",
    "立": "lập",
    "七": "thất",
    "玄": "huyền",
    "墨": "mặc",
    "夫": "phu",
}

_dict_lock = threading.Lock()
_dict_cache: dict[str, str] | None = None


def load_hanviet_dict(dict_path: Path | None = None) -> dict[str, str]:
    global _dict_cache
    if dict_path is None and _dict_cache is not None:
        return _dict_cache

    target = dict_path or DEFAULT_DICT_PATH
    with _dict_lock:
        if dict_path is None and _dict_cache is not None:
            return _dict_cache
        loaded: dict[str, str] = {}
        if target.is_file():
            try:
                with gzip.open(target, "rb") as gf:
                    raw = json.loads(gf.read().decode("utf-8"))
                    if isinstance(raw, dict):
                        loaded = {str(k): str(v) for k, v in raw.items() if k and v}
            except (OSError, json.JSONDecodeError, EOFError):
                loaded = {}
        if not loaded:
            loaded = dict(_FALLBACK_DICT)
        if dict_path is None:
            _dict_cache = loaded
        return loaded


def han_to_viet_phrase(
    span: str,
    *,
    capitalize_first: bool = False,
    hv_dict: dict[str, str] | None = None,
) -> str | None:
    """Convert a Han span to space-separated Sino-Vietnamese syllables if 100% covered."""
    clean = (span or "").strip()
    if not clean:
        return None
    table = hv_dict if hv_dict is not None else load_hanviet_dict()
    syllables: list[str] = []
    for ch in clean:
        reading = table.get(ch)
        if not reading:
            return None
        syllables.append(reading)
    if not syllables:
        return None
    if capitalize_first:
        syllables = [s[:1].upper() + s[1:] for s in syllables]
    return " ".join(syllables)


def _should_capitalize_context(text: str, start: int) -> bool:
    if start <= 0:
        return True
    prefix = text[max(0, start - 20) : start].rstrip(" \t")
    if not prefix:
        return True
    last_char = prefix[-1]
    if last_char in "\n.?!:…“\"'([—":
        return True
    return False


def local_repair_han(
    text: str,
    glossary: list[dict[str, Any]] | None = None,
    *,
    max_span_len: int = 4,
    hv_dict: dict[str, str] | None = None,
) -> tuple[str, int, int]:
    """Repair leftover Han spans locally using glossary first, then Hán–Việt dictionary.

    Returns `(new_text, local_repaired_count, remaining_han_chars)`.
    """
    if not text:
        return text, 0, 0
    if not HAN_CHAR_RE.search(text):
        return text, 0, 0

    out = text
    repaired_count = 0

    # Step A: replace any leftover Han that matches glossary (longest-first)
    if glossary:
        pairs: list[tuple[str, str]] = []
        seen_src: set[str] = set()
        for item in glossary:
            if not isinstance(item, dict):
                continue
            src = str(item.get("src") or "").strip()
            dst = str(item.get("dst") or "").strip()
            if src and dst and src not in seen_src and HAN_CHAR_RE.search(src):
                seen_src.add(src)
                pairs.append((src, dst))
        pairs.sort(key=lambda kv: -len(kv[0]))
        for src, dst in pairs:
            if src in out:
                occurrences = out.count(src)
                out = out.replace(src, dst)
                repaired_count += occurrences

    # Step B: replace short leftover Han runs via local Sino-Vietnamese table
    if max_span_len > 0 and HAN_CHAR_RE.search(out):
        table = hv_dict if hv_dict is not None else load_hanviet_dict()

        def _replace_run(match: re.Match[str]) -> str:
            nonlocal repaired_count
            span = match.group(0)
            if len(span) > max_span_len:
                return span
            cap = _should_capitalize_context(out, match.start())
            converted = han_to_viet_phrase(span, capitalize_first=cap, hv_dict=table)
            if not converted:
                return span
            repaired_count += 1
            before = out[match.start() - 1] if match.start() > 0 else ""
            after = out[match.end()] if match.end() < len(out) else ""
            lead = " " if before and before.isalnum() else ""
            trail = " " if after and after.isalnum() else ""
            return f"{lead}{converted}{trail}"

        out = HAN_RUN_RE.sub(_replace_run, out)

    remaining_han = len(HAN_CHAR_RE.findall(out))
    return out, repaired_count, remaining_han
