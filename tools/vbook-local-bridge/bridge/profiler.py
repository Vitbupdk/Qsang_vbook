"""Book profiler: prompt builder and JSON response parser for high-tier model analysis."""

from __future__ import annotations

import json
import re
from typing import Any

from .prompts import STYLE_MAP


ALLOWED_GLOSSARY_KINDS = {
    "person",
    "place",
    "sect",
    "realm",
    "skill",
    "item",
    "title",
    "term",
}

MAX_SAMPLE_CHARS = 18000
MAX_TOC_TITLES = 40
MAX_GLOSSARY_ITEMS = 200
MAX_EXISTING_GLOSSARY_IN_PROMPT = 150

_FENCE_RE = re.compile(r"```(?:json)?\s*(.*?)\s*```", re.DOTALL | re.IGNORECASE)
_TAG_RE = re.compile(r"<TRANSLATION>(.*?)</TRANSLATION>", re.DOTALL | re.IGNORECASE)


def _trim_samples(
    sample_chapters: list[dict[str, Any]],
    max_total_chars: int = MAX_SAMPLE_CHARS,
) -> list[dict[str, Any]]:
    trimmed: list[dict[str, Any]] = []
    remaining = max(0, int(max_total_chars))
    for idx, ch in enumerate(sample_chapters):
        if remaining <= 0:
            break
        if not isinstance(ch, dict):
            continue
        content = str(ch.get("content") or ch.get("text") or "").strip()
        if not content:
            continue
        title = str(ch.get("title") or f"Chương mẫu {idx + 1}").strip()
        pos = ch.get("position")
        if len(content) > remaining:
            content = content[:remaining].rstrip() + "\n[...đã cắt bớt...]"
        trimmed.append({"position": pos, "title": title, "content": content})
        remaining -= len(content)
    return trimmed


def build_book_analysis_prompt(
    *,
    title: str = "",
    author: str = "",
    description: str = "",
    toc_titles: list[str] | None = None,
    sample_chapters: list[dict[str, Any]] | None = None,
    existing_profile: dict[str, Any] | None = None,
    existing_glossary: list[dict[str, Any]] | None = None,
    wrap_tags: bool = False,
    strict_json_retry: bool = False,
) -> tuple[str, str]:
    style_ids = list(STYLE_MAP.keys())
    style_desc = "\n".join(f"- {sid}: {STYLE_MAP[sid]['name']}" for sid in style_ids)
    kinds_str = "|".join(sorted(ALLOWED_GLOSSARY_KINDS))

    sys_parts = [
        "Bạn là biên tập viên dịch thuật tiểu thuyết Trung–Việt chuyên nghiệp.",
        "Nhiệm vụ: đọc kỹ thông tin bộ truyện và các chương mẫu tiếng Trung để xây dựng:",
        "1. `suggested_style`: chọn ĐÚNG 1 id văn phong phù hợp nhất từ danh sách sau:\n" + style_desc,
        "2. `summary`: tóm tắt ngắn gọn bối cảnh và cốt truyện bằng tiếng Việt (1–2 câu).",
        (
            "3. `book_prompt`: hướng dẫn dịch riêng gọn sắc (150–350 từ tiếng Việt) để model nhỏ (Flash) "
            "bám sát khi dịch các chương sau. Bắt buộc đề cập: giọng văn/không khí truyện, ngôi kể, "
            "quy tắc xưng hô cụ thể giữa các nhân vật chính/phụ, hệ thống cảnh giới/sức mạnh/tổ chức, "
            "và lưu ý thuật ngữ đặc thù để không bị lệch giọng hay nhầm vai vế."
        ),
        (
            "4. `glossary`: danh sách thuật ngữ quan trọng thực sự xuất hiện trong truyện dạng mảng JSON: "
            f'[{{"src": "<chữ Hán>", "dst": "<nghĩa/Hán Việt>", "kind": "{kinds_str}", "note": "<giới tính/vai vế/mô tả ngắn>"}}]. '
            "Ưu tiên tên nhân vật, địa danh, môn phái/tổ chức, cảnh giới, công pháp/chiêu thức, pháp bảo/vật phẩm, danh hiệu. "
            "Không đưa từ ngữ thông dụng hằng ngày."
        ),
        (
            "ĐỊNH DẠNG ĐẦU RA: Chỉ trả về DUY NHẤT một JSON object hợp lệ với 4 khóa: "
            "`suggested_style`, `summary`, `book_prompt`, `glossary`. Không giải thích thêm."
        ),
    ]

    if existing_profile or existing_glossary:
        sys_parts.append(
            "NGUYÊN TẮC CẬP NHẬT: Truyện đã có hồ sơ/từ điển cũ. Bắt buộc GIỮ NHẤT QUÁN các cách dịch "
            "tên riêng và quy tắc xưng hô đã có, chỉ bổ sung thực thể mới hoặc tinh chỉnh chi tiết quan trọng hơn."
        )

    if strict_json_retry:
        sys_parts.append(
            "LƯU Ý KHẮC PHỤC: Lần trước phản hồi không phải JSON hợp lệ hoặc thiếu nội dung. "
            "Hãy trả đúng JSON thuần, không chữ dẫn nhập, không dấu phẩy thừa."
        )

    if wrap_tags:
        sys_parts.append(
            "Đặt toàn bộ JSON duy nhất bên trong cặp thẻ <TRANSLATION>...</TRANSLATION>. "
            "Không xuất bất kỳ văn bản nào khác ngoài cặp thẻ."
        )

    user_sections: list[str] = []
    meta_lines = []
    if title.strip():
        meta_lines.append(f"Tên truyện: {title.strip()}")
    if author.strip():
        meta_lines.append(f"Tác giả: {author.strip()}")
    if meta_lines:
        user_sections.append("\n".join(meta_lines))

    if description.strip():
        desc_text = description.strip()[:2500]
        user_sections.append("Văn án / Giới thiệu:\n" + desc_text)

    if existing_profile:
        ex_parts = []
        if existing_profile.get("suggested_style"):
            ex_parts.append(f"- Văn phong hiện tại: {existing_profile['suggested_style']}")
        if existing_profile.get("summary"):
            ex_parts.append(f"- Tóm tắt hiện tại: {existing_profile['summary']}")
        if existing_profile.get("book_prompt"):
            ex_parts.append(f"- Prompt hiện tại:\n{existing_profile['book_prompt']}")
        if ex_parts:
            user_sections.append("HỒ SƠ ĐÃ CÓ (giữ nhất quán):\n" + "\n".join(ex_parts))

    if existing_glossary:
        gloss_lines = []
        for item in existing_glossary[:MAX_EXISTING_GLOSSARY_IN_PROMPT]:
            src = str(item.get("src") or "").strip()
            dst = str(item.get("dst") or "").strip()
            if src and dst:
                kind = str(item.get("kind") or "term").strip()
                note = str(item.get("note") or "").strip()
                suffix = f" ({note})" if note else ""
                gloss_lines.append(f"- {src} => {dst} [{kind}]{suffix}")
        if gloss_lines:
            user_sections.append("TỪ ĐIỂN ĐÃ CÓ (giữ nguyên cách dịch):\n" + "\n".join(gloss_lines))

    clean_toc = [str(t).strip() for t in (toc_titles or []) if str(t).strip()][:MAX_TOC_TITLES]
    if clean_toc:
        user_sections.append(
            "MỤC LỤC MẪU:\n" + "\n".join(f"- {t}" for t in clean_toc)
        )

    samples = _trim_samples(sample_chapters or [], MAX_SAMPLE_CHARS)
    if samples:
        ch_blocks = []
        for i, ch in enumerate(samples, start=1):
            label = f"[Chương mẫu {i}: {ch['title']}]"
            ch_blocks.append(f"{label}\n{ch['content']}")
        user_sections.append("NỘI DUNG CHƯƠNG MẪU:\n\n" + "\n\n---\n\n".join(ch_blocks))

    if not user_sections:
        user_sections.append("Không có nội dung mẫu bổ sung.")

    return "\n\n".join(sys_parts), "\n\n".join(user_sections)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = str(raw_text or "").strip()
    if not text:
        raise ValueError("Phản hồi phân tích rỗng.")

    tag_match = _TAG_RE.search(text)
    if tag_match:
        text = tag_match.group(1).strip()

    fence_match = _FENCE_RE.search(text)
    if fence_match:
        text = fence_match.group(1).strip()

    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        candidate = text[start : end + 1]
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSON phân tích không hợp lệ: {exc}") from exc

    raise ValueError("Không tìm thấy JSON object hợp lệ trong phản hồi của model.")


def parse_book_analysis_response(raw_text: str) -> dict[str, Any]:
    data = _extract_json_object(raw_text)

    raw_style = str(data.get("suggested_style") or "").strip()
    suggested_style = raw_style if raw_style in STYLE_MAP else ""
    summary = str(data.get("summary") or "").strip()
    book_prompt = str(data.get("book_prompt") or "").strip()

    raw_glossary = data.get("glossary")
    cleaned_glossary: list[dict[str, Any]] = []
    seen_src: set[str] = set()
    if isinstance(raw_glossary, list):
        for item in raw_glossary:
            if not isinstance(item, dict):
                continue
            src = str(item.get("src") or item.get("key") or item.get("source") or "").strip()
            dst = str(item.get("dst") or item.get("value") or item.get("target") or "").strip()
            if not src or not dst or src == dst:
                continue
            if src in seen_src:
                continue
            kind = str(item.get("kind") or item.get("type") or "term").strip().lower()
            if kind not in ALLOWED_GLOSSARY_KINDS:
                kind = "term"
            note = str(item.get("note") or "").strip()
            seen_src.add(src)
            cleaned_glossary.append(
                {
                    "src": src,
                    "dst": dst,
                    "kind": kind,
                    "note": note,
                    "priority": 5,
                }
            )
            if len(cleaned_glossary) >= MAX_GLOSSARY_ITEMS:
                break

    if not book_prompt and not cleaned_glossary:
        raise ValueError("Phản hồi JSON thiếu cả `book_prompt` lẫn `glossary`.")

    return {
        "suggested_style": suggested_style,
        "summary": summary,
        "book_prompt": book_prompt,
        "glossary": cleaned_glossary,
    }


def build_rolling_glossary_prompt(
    *,
    title: str = "",
    author: str = "",
    sample_chapters: list[dict[str, Any]] | None = None,
    existing_glossary: list[dict[str, Any]] | None = None,
    wrap_tags: bool = False,
    strict_json_retry: bool = False,
) -> tuple[str, str]:
    """Prompt to extract ONLY new glossary entities from recent/current chapters."""
    kinds_str = "|".join(sorted(ALLOWED_GLOSSARY_KINDS))
    sys_parts = [
        "Bạn là biên tập viên thuật ngữ tiểu thuyết Trung–Việt chuyên nghiệp.",
        (
            "Nhiệm vụ: đọc các chương mới tiếng Trung dưới đây và CHỈ trích xuất "
            "các tên riêng/thuật ngữ QUAN TRỌNG **CHƯA CÓ** trong danh sách từ điển đã có."
        ),
        (
            f'Định dạng trả về DUY NHẤT JSON hợp lệ: {{"glossary": [{{"src": "<chữ Hán>", '
            f'"dst": "<Hán Việt/nghĩa>", "kind": "{kinds_str}", "note": "<vai vế/mô tả ngắn>"}}]}}. '
            'Nếu không có thuật ngữ mới quan trọng, trả {"glossary": []}.'
        ),
        "Ưu tiên: nhân vật mới, địa danh/bản đồ mới, môn phái/thế lực mới, cảnh giới, công pháp/chiêu thức, pháp bảo, danh hiệu.",
        "KHÔNG lặp lại mục đã có trong từ điển, KHÔNG đưa từ thông dụng hằng ngày, KHÔNG giải thích thêm.",
    ]
    if strict_json_retry:
        sys_parts.append(
            "LƯU Ý KHẮC PHỤC: Lần trước không phải JSON hợp lệ. Trả DUY NHẤT JSON thuần có khóa `glossary`."
        )
    if wrap_tags:
        sys_parts.append(
            "Đặt toàn bộ JSON duy nhất bên trong cặp thẻ <TRANSLATION>...</TRANSLATION>."
        )

    user_sections: list[str] = []
    meta = []
    if title.strip():
        meta.append(f"Tên truyện: {title.strip()}")
    if author.strip():
        meta.append(f"Tác giả: {author.strip()}")
    if meta:
        user_sections.append("\n".join(meta))

    if existing_glossary:
        ex_lines = []
        for item in existing_glossary[:MAX_EXISTING_GLOSSARY_IN_PROMPT * 2]:
            src = str(item.get("src") or "").strip()
            dst = str(item.get("dst") or "").strip()
            if src and dst:
                ex_lines.append(f"- {src} => {dst}")
        if ex_lines:
            user_sections.append("TỪ ĐIỂN ĐÃ CÓ (KHÔNG TRÍCH LẠI):\n" + "\n".join(ex_lines))

    samples = _trim_samples(sample_chapters or [], 15000)
    if samples:
        ch_blocks = [
            f"[Chương {i}: {ch['title']}]\n{ch['content']}"
            for i, ch in enumerate(samples, start=1)
        ]
        user_sections.append("CHƯƠNG MỚI CẦN QUÉT:\n\n" + "\n\n---\n\n".join(ch_blocks))

    return "\n\n".join(sys_parts), "\n\n".join(user_sections)


def parse_rolling_glossary_response(
    raw_text: str,
    existing_srcs: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Parse rolling glossary JSON; empty glossary list is valid."""
    data = _extract_json_object(raw_text)
    raw_glossary = data.get("glossary")
    if not isinstance(raw_glossary, list):
        raise ValueError("Phản hồi JSON thiếu mảng `glossary`.")

    skip = set(existing_srcs or set())
    cleaned: list[dict[str, Any]] = []
    seen_src: set[str] = set()
    for item in raw_glossary:
        if not isinstance(item, dict):
            continue
        src = str(item.get("src") or item.get("key") or item.get("source") or "").strip()
        dst = str(item.get("dst") or item.get("value") or item.get("target") or "").strip()
        if not src or not dst or src == dst:
            continue
        if src in skip or src in seen_src:
            continue
        kind = str(item.get("kind") or item.get("type") or "term").strip().lower()
        if kind not in ALLOWED_GLOSSARY_KINDS:
            kind = "term"
        note = str(item.get("note") or "").strip()
        seen_src.add(src)
        cleaned.append(
            {
                "src": src,
                "dst": dst,
                "kind": kind,
                "note": note,
                "priority": 5,
            }
        )
        if len(cleaned) >= MAX_GLOSSARY_ITEMS:
            break
    return cleaned
