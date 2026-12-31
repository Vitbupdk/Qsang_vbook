"""Output validation and leftover CJK detection / repair helpers."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any


HAN_RUN_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]+")
HAN_CHAR_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")
REPEAT_LOOP_RE = re.compile(r"(.{30,}?)\1{3,}", re.DOTALL)
JSON_FENCE_RE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL | re.IGNORECASE)


def count_han(text: str) -> int:
    return len(HAN_CHAR_RE.findall(text or ""))


def find_remaining_han_spans(
    text: str,
    *,
    max_spans: int = 30,
    context_radius: int = 80,
) -> list[dict[str, str]]:
    """Find unique remaining Han character runs with surrounding context."""
    if not text:
        return []
    spans: list[dict[str, str]] = []
    seen: set[str] = set()
    for match in HAN_RUN_RE.finditer(text):
        src = match.group(0)
        if src in seen:
            continue
        seen.add(src)
        start = max(0, match.start() - context_radius)
        end = min(len(text), match.end() + context_radius)
        context = text[start:end].replace("\n", " ")
        spans.append({"src": src, "context": context})
        if len(spans) >= max_spans:
            break
    return spans


def apply_repairs(text: str, repairs: list[dict[str, Any]]) -> tuple[str, int]:
    """Apply longest-first Han span replacements. Returns (new_text, count_replaced)."""
    if not text or not repairs:
        return text, 0
    cleaned: list[tuple[str, str]] = []
    seen: set[str] = set()
    for item in repairs:
        if not isinstance(item, dict):
            continue
        src = str(item.get("src") or "").strip()
        dst = str(item.get("dst") or "").strip()
        if not src or not dst or src in seen:
            continue
        if count_han(src) == 0:
            continue
        # Do not accept a repair that still leaves Han characters identical
        if dst == src:
            continue
        seen.add(src)
        cleaned.append((src, dst))

    cleaned.sort(key=lambda pair: -len(pair[0]))
    out = text
    replaced = 0
    for src, dst in cleaned:
        if src in out:
            out = out.replace(src, dst)
            replaced += 1
    return out, replaced


def parse_repair_response(raw: str) -> list[dict[str, Any]]:
    """Extract repairs array from raw LLM JSON response."""
    if not raw or not raw.strip():
        return []
    candidate = raw.strip()
    fence = JSON_FENCE_RE.search(candidate)
    if fence:
        candidate = fence.group(1)
    else:
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start != -1 and end > start:
            candidate = candidate[start : end + 1]
    try:
        data = json.loads(candidate)
    except json.JSONDecodeError:
        return []
    if isinstance(data, dict) and isinstance(data.get("repairs"), list):
        return data["repairs"]
    return []


@dataclass
class ValidationResult:
    ok: bool
    reason: str = ""
    han_ratio: float = 0.0
    remaining_han: int = 0
    truncated: bool = False
    looped: bool = False


def validate_translation(
    src_text: str,
    translated_text: str,
    dst_lang: str = "vi",
    source_type: str = "chapterContent",
) -> ValidationResult:
    src = (src_text or "").strip()
    out = (translated_text or "").strip()

    if not src:
        return ValidationResult(ok=True)
    if not out:
        return ValidationResult(ok=False, reason="empty_output", truncated=True)

    # Detect repetitive loop (>= 30 chars repeated >= 4 times consecutively)
    if REPEAT_LOOP_RE.search(out):
        return ValidationResult(ok=False, reason="repetitive_loop", looped=True)

    src_han = count_han(src)
    out_han = count_han(out)
    dst_is_vi = (dst_lang or "").lower().startswith("vi")

    if dst_is_vi and src_han >= 10:
        ratio = out_han / float(src_han)
        if ratio > 0.40:
            return ValidationResult(
                ok=False,
                reason="untranslated_high_han_ratio",
                han_ratio=ratio,
                remaining_han=out_han,
            )
    else:
        ratio = (out_han / float(src_han)) if src_han > 0 else 0.0

    # Detect severe truncation relative to CJK source length
    if dst_is_vi and src_han >= 40 and source_type == "chapterContent":
        # Vietnamese output is normally ~2.5-4.5 chars per Han char; <0.75 is <25% expected
        expected_min = src_han * 0.75
        if len(out) < expected_min:
            return ValidationResult(
                ok=False,
                reason="truncated_output",
                han_ratio=ratio,
                remaining_han=out_han,
                truncated=True,
            )

    return ValidationResult(
        ok=True,
        han_ratio=ratio,
        remaining_han=out_han,
    )


_CLASSICAL_PARTICLES_RE = re.compile(r"[之乎者也矣焉哉曰夫盖岂]")


def is_complex_chinese_chunk(text: str) -> tuple[bool, str]:
    """Detect poetry or dense classical prose that benefits from direct escalation."""
    raw = (text or "").strip()
    if not raw:
        return False, ""
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    # Detect poetry / verse block: >= 4 short lines with 5-16 Han chars and verse punctuation
    verse_lines = 0
    for ln in lines:
        han_len = count_han(ln)
        if 5 <= han_len <= 16 and len(ln) <= 22:
            if any(p in ln for p in ("，", "。", "？", "！", "；")):
                verse_lines += 1
    if verse_lines >= 4 and (verse_lines / max(1, len(lines))) >= 0.45:
        return True, "classical_poetry"

    src_han = count_han(raw)
    if 30 <= src_han <= 1800:
        particles = len(_CLASSICAL_PARTICLES_RE.findall(raw))
        if particles >= 6 and (particles / float(src_han)) >= 0.04:
            return True, "classical_prose"

    return False, ""
