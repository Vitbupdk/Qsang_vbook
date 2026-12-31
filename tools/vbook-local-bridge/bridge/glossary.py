"""Glossary merging, substring filtering, hashing, formatting and Name.txt parsing."""

from __future__ import annotations

import hashlib
import json
from typing import Any, Iterable

from .storage import BridgeStorage


GLOBAL_BOOK_ID = "_global"


def normalize_entry(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    src = str(raw.get("src") or raw.get("key") or raw.get("source") or "").strip()
    dst = str(raw.get("dst") or raw.get("value") or raw.get("target") or "").strip()
    if not src or not dst:
        return None
    kind = str(raw.get("kind") or raw.get("type") or "term").strip() or "term"
    note = str(raw.get("note") or "").strip()
    try:
        priority = int(raw.get("priority") or 0)
    except (TypeError, ValueError):
        priority = 0
    return {
        "src": src,
        "dst": dst,
        "kind": kind,
        "note": note,
        "priority": priority,
    }


def parse_name_txt(content: str, kind: str = "term") -> list[dict[str, Any]]:
    """Parse common Name.txt / VietPhrase.txt format (`韩立=Hàn Lập` per line)."""
    out: list[dict[str, Any]] = []
    for line in content.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or line.startswith("//"):
            continue
        sep = "=" if "=" in line else ("\t" if "\t" in line else None)
        if not sep:
            continue
        src, dst = line.split(sep, 1)
        src = src.strip()
        # VietPhrase often has multiple meanings separated by /
        dst = dst.split("/", 1)[0].strip()
        if src and dst:
            out.append({"src": src, "dst": dst, "kind": kind, "note": "", "priority": 0})
    return out


def merge_glossary_tiers(
    global_entries: Iterable[dict[str, Any]],
    book_entries: Iterable[dict[str, Any]],
    payload_entries: Iterable[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Merge 3 tiers with precedence: payload > book > global."""
    merged: dict[str, dict[str, Any]] = {}
    for tier_items in (global_entries, book_entries, payload_entries):
        for raw in tier_items:
            norm = normalize_entry(raw)
            if norm:
                merged[norm["src"]] = norm
    return list(merged.values())


def filter_glossary_for_text(
    entries: Iterable[dict[str, Any]],
    text: str,
    max_terms: int = 100,
) -> list[dict[str, Any]]:
    """Return entries whose `src` actually appears in `text`, longest-first."""
    if not text or max_terms <= 0:
        return []
    hits: list[dict[str, Any]] = []
    seen: set[str] = set()
    for raw in entries:
        norm = normalize_entry(raw)
        if not norm:
            continue
        src = norm["src"]
        if src in seen:
            continue
        if src in text:
            seen.add(src)
            hits.append(norm)
    hits.sort(key=lambda e: (-e["priority"], -len(e["src"]), e["src"]))
    return hits[:max_terms]


def compute_glossary_hash(matched_entries: Iterable[dict[str, Any]]) -> str:
    canonical = sorted(
        (
            str(e["src"]),
            str(e["dst"]),
            str(e.get("kind") or "term"),
            str(e.get("note") or ""),
        )
        for e in matched_entries
    )
    payload = json.dumps(canonical, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def format_glossary_prompt(matched_entries: Iterable[dict[str, Any]]) -> str:
    lines: list[str] = []
    for e in matched_entries:
        src = e["src"]
        dst = e["dst"]
        kind = e.get("kind") or "term"
        note = e.get("note") or ""
        if note:
            lines.append(f"- {src} => {dst} [{kind}] ({note})")
        elif kind and kind != "term":
            lines.append(f"- {src} => {dst} [{kind}]")
        else:
            lines.append(f"- {src} => {dst}")
    if not lines:
        return ""
    header = "BẢNG TỪ ĐIỂN BẮT BUỘC (giữ chính xác, không đổi cách viết):"
    return header + "\n" + "\n".join(lines)


class GlossaryEngine:
    """High-level helper wrapping BridgeStorage glossary operations."""

    def __init__(self, storage: BridgeStorage, max_terms: int = 100) -> None:
        self.storage = storage
        self.max_terms = max(0, int(max_terms))

    def resolve_for_text(
        self,
        *,
        book_id: str,
        text: str,
        payload_glossary: list[dict[str, Any]] | None = None,
        max_terms: int | None = None,
    ) -> tuple[list[dict[str, Any]], str]:
        global_items = self.storage.list_glossary(GLOBAL_BOOK_ID, limit=5000)
        book_items = (
            self.storage.list_glossary(book_id, limit=5000)
            if book_id and book_id != GLOBAL_BOOK_ID
            else []
        )
        merged = merge_glossary_tiers(global_items, book_items, payload_glossary or [])
        limit = self.max_terms if max_terms is None else max_terms
        matched = filter_glossary_for_text(merged, text, max_terms=limit)
        return matched, compute_glossary_hash(matched)
