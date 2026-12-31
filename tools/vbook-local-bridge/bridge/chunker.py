"""CJK-aware text chunker preserving exact separators and TOC line numbering."""

from __future__ import annotations

import re
from dataclasses import dataclass


CJK_RE = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]")
PARAGRAPH_SPLIT_RE = re.compile(r"(\n{2,})")
LINE_SPLIT_RE = re.compile(r"(\n)")
SENTENCE_END_RE = re.compile(r"([。！？!?…]+(?:[”’\"'」』）)]*)?)")
TOC_PREFIX_RE = re.compile(r"^\s*\[(\d+)\]\s*(.*)$")


def is_cjk(ch: str) -> bool:
    return bool(CJK_RE.match(ch))


def text_weight(text: str, cjk_weight: float = 2.6) -> float:
    total = 0.0
    for ch in text:
        if ("\u3400" <= ch <= "\u9fff") or ("\uf900" <= ch <= "\ufaff"):
            total += cjk_weight
        else:
            total += 1.0
    return total


def normalize_newlines(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


@dataclass
class TextChunk:
    text: str
    separator_before: str = ""


def _split_long_sentence(text: str, max_weight: float) -> list[str]:
    """Hard split fallback when even a single sentence exceeds max_weight."""
    parts: list[str] = []
    cur: list[str] = []
    cur_w = 0.0
    for ch in text:
        w = 2.6 if (("\u3400" <= ch <= "\u9fff") or ("\uf900" <= ch <= "\ufaff")) else 1.0
        if cur and cur_w + w > max_weight:
            parts.append("".join(cur))
            cur = [ch]
            cur_w = w
        else:
            cur.append(ch)
            cur_w += w
    if cur:
        parts.append("".join(cur))
    return parts


def _split_by_sentences(line: str, max_weight: float) -> list[str]:
    """Split a long single-line string at Chinese/Latin sentence boundaries."""
    tokens = SENTENCE_END_RE.split(line)
    sentences: list[str] = []
    i = 0
    while i < len(tokens):
        seg = tokens[i]
        punct = tokens[i + 1] if i + 1 < len(tokens) else ""
        combined = seg + punct
        if combined:
            sentences.append(combined)
        i += 2

    if not sentences:
        return [line]

    chunks: list[str] = []
    cur = ""
    cur_w = 0.0
    for sent in sentences:
        sw = text_weight(sent)
        if sw > max_weight:
            if cur:
                chunks.append(cur)
                cur = ""
                cur_w = 0.0
            chunks.extend(_split_long_sentence(sent, max_weight))
            continue
        if cur and cur_w + sw > max_weight:
            chunks.append(cur)
            cur = sent
            cur_w = sw
        else:
            cur += sent
            cur_w += sw
    if cur:
        chunks.append(cur)
    return chunks


def _tokenize_with_separators(text: str, pattern: re.Pattern[str]) -> list[tuple[str, str]]:
    """Return list of (separator_before, unit_text)."""
    raw = pattern.split(text)
    items: list[tuple[str, str]] = []
    sep = ""
    for idx, part in enumerate(raw):
        if idx % 2 == 1:
            sep = part
        else:
            items.append((sep, part))
            sep = ""
    if sep:
        items.append((sep, ""))
    return items


def _expand_oversized_units(
    units: list[tuple[str, str]],
    max_weight: float,
) -> list[tuple[str, str]]:
    expanded: list[tuple[str, str]] = []
    for sep, body in units:
        if text_weight(body) <= max_weight:
            expanded.append((sep, body))
            continue
        # Try splitting by single newline first
        line_units = _tokenize_with_separators(body, LINE_SPLIT_RE)
        if len(line_units) > 1:
            for j, (lsep, lbody) in enumerate(line_units):
                use_sep = sep if j == 0 else lsep
                if text_weight(lbody) <= max_weight:
                    expanded.append((use_sep, lbody))
                else:
                    sents = _split_by_sentences(lbody, max_weight)
                    for k, sent in enumerate(sents):
                        expanded.append((use_sep if k == 0 else "", sent))
        else:
            sents = _split_by_sentences(body, max_weight)
            for k, sent in enumerate(sents):
                expanded.append((sep if k == 0 else "", sent))
    return expanded


def split_chunks(text: str, max_weight: float = 7500) -> list[TextChunk]:
    """Split prose text into balanced chunks preserving exact separators.

    Concatenating `"".join(c.separator_before + c.text for c in chunks)` equals
    the normalized input text byte-for-byte.
    """
    norm = normalize_newlines(text)
    if not norm:
        return [TextChunk(text="", separator_before="")]

    if text_weight(norm) <= max_weight:
        return [TextChunk(text=norm, separator_before="")]

    para_units = _tokenize_with_separators(norm, PARAGRAPH_SPLIT_RE)
    units = _expand_oversized_units(para_units, max_weight)

    chunks: list[TextChunk] = []
    cur_text = ""
    cur_sep = ""
    cur_w = 0.0
    has_cur = False

    for sep, body in units:
        bw = text_weight(body)
        sw = text_weight(sep)
        if not has_cur:
            cur_sep = sep
            cur_text = body
            cur_w = bw
            has_cur = True
            continue
        if cur_w + sw + bw <= max_weight:
            cur_text += sep + body
            cur_w += sw + bw
        else:
            chunks.append(TextChunk(text=cur_text, separator_before=cur_sep))
            cur_sep = sep
            cur_text = body
            cur_w = bw

    if has_cur:
        chunks.append(TextChunk(text=cur_text, separator_before=cur_sep))

    return chunks


def join_chunks(chunks: list[TextChunk]) -> str:
    return "".join(c.separator_before + c.text for c in chunks)


def extract_tail_context(translated_text: str, max_sentences: int = 3, max_chars: int = 360) -> str:
    """Extract the last 2-3 sentences of translated text for continuity."""
    cleaned = translated_text.strip()
    if not cleaned:
        return ""
    tokens = SENTENCE_END_RE.split(cleaned)
    sentences: list[str] = []
    i = 0
    while i < len(tokens):
        seg = tokens[i]
        punct = tokens[i + 1] if i + 1 < len(tokens) else ""
        s = (seg + punct).strip()
        if s:
            sentences.append(s)
        i += 2
    if not sentences:
        return cleaned[-max_chars:]
    tail = " ".join(sentences[-max_sentences:])
    if len(tail) > max_chars:
        tail = tail[-max_chars:]
    return tail


# ── TOC Numbered-Line Helpers ──────────────────────────────────────────

def split_toc_chunks(
    text: str,
    max_lines: int = 80,
    max_chars: int = 4000,
) -> list[list[str]]:
    lines = normalize_newlines(text).split("\n")
    chunks: list[list[str]] = []
    cur: list[str] = []
    cur_chars = 0
    for line in lines:
        line_len = len(line) + 1
        if cur and (len(cur) >= max_lines or cur_chars + line_len > max_chars):
            chunks.append(cur)
            cur = [line]
            cur_chars = line_len
        else:
            cur.append(line)
            cur_chars += line_len
    if cur:
        chunks.append(cur)
    return chunks


def format_numbered_lines(lines: list[str]) -> str:
    return "\n".join(f"[{idx + 1}] {line}" for idx, line in enumerate(lines))


def parse_numbered_lines(output: str, expected_count: int) -> list[str] | None:
    """Parse `[1] ...` numbered lines back into a list of length expected_count."""
    if expected_count <= 0:
        return []
    mapped: dict[int, str] = {}
    for raw_line in normalize_newlines(output).split("\n"):
        stripped = raw_line.strip()
        if not stripped:
            continue
        m = TOC_PREFIX_RE.match(stripped)
        if not m:
            continue
        idx = int(m.group(1))
        if 1 <= idx <= expected_count:
            mapped[idx] = m.group(2).strip()
    if len(mapped) != expected_count:
        return None
    return [mapped[i] for i in range(1, expected_count + 1)]
