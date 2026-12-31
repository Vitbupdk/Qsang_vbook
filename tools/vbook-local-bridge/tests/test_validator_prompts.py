"""Unit tests for leftover Han validation, repair parsing and prompt rendering."""

from __future__ import annotations

import unittest

from bridge.glossary import format_glossary_prompt
from bridge.prompts import build_system_prompt, public_styles
from bridge.validator import (
    apply_repairs,
    find_remaining_han_spans,
    parse_repair_response,
    validate_translation,
)


class TestValidatorPrompts(unittest.TestCase):
    def test_find_and_apply_remaining_han_repairs(self) -> None:
        text = "Hàn Lập nhìn về phía 七玄门, trong tay cầm một bình 掌天瓶 bí ẩn."
        spans = find_remaining_han_spans(text)
        self.assertEqual([s["src"] for s in spans], ["七玄门", "掌天瓶"])
        self.assertIn("Hàn Lập", spans[0]["context"])

        raw_llm = '```json\n{"repairs":[{"src":"七玄门","dst":"Thất Huyền Môn"},{"src":"掌天瓶","dst":"Chưởng Thiên Bình"}]}\n```'
        repairs = parse_repair_response(raw_llm)
        repaired, cnt = apply_repairs(text, repairs)
        self.assertEqual(cnt, 2)
        self.assertIn("Thất Huyền Môn", repaired)
        self.assertIn("Chưởng Thiên Bình", repaired)
        self.assertEqual(find_remaining_han_spans(repaired), [])

    def test_validate_detects_untranslated(self) -> None:
        src = "韩立站在青石阶前，抬头望向高耸入云的七玄门山门，眼神平静而深沉。"
        vr = validate_translation(src, src, dst_lang="vi")
        self.assertFalse(vr.ok)
        self.assertEqual(vr.reason, "untranslated_high_han_ratio")

    def test_validate_detects_loop(self) -> None:
        src = "韩立抬头望向山门。" * 5
        looped = ("Hàn Lập bước lên bậc thang đá xanh không ngừng nghỉ. ") * 6
        vr = validate_translation(src, looped, dst_lang="vi")
        self.assertFalse(vr.ok)
        self.assertEqual(vr.reason, "repetitive_loop")

    def test_validate_detects_truncation(self) -> None:
        src = "韩立站在青石阶前，抬头望向高耸入云的七玄门山门，眼神平静。" * 4
        vr = validate_translation(src, "Quá ngắn.", dst_lang="vi", source_type="chapterContent")
        self.assertFalse(vr.ok)
        self.assertEqual(vr.reason, "truncated_output")

    def test_prompt_rendering_includes_all_sections(self) -> None:
        styles = public_styles()
        self.assertGreaterEqual(len(styles), 13)
        gloss_prompt = format_glossary_prompt(
            [{"src": "韩立", "dst": "Hàn Lập", "kind": "person", "note": "nam chính"}]
        )
        prompt = build_system_prompt(
            src_lang="zh-CN",
            dst_lang="vi",
            source_type="chapterContent",
            style_id="huyen-huyen",
            glossary_prompt=gloss_prompt,
            tail_context="Trương Thiết thở dốc nhìn lên.",
            custom_instruction="Xưng ta/ngươi với kẻ địch.",
            book_title="Phàm Nhân Tu Tiên",
            book_author="Vong Ngữ",
            wrap_tags=True,
        )
        self.assertIn("Hàn Lập", prompt)
        self.assertIn("nam chính", prompt)
        self.assertIn("Trương Thiết thở dốc nhìn lên.", prompt)
        self.assertIn("Xưng ta/ngươi với kẻ địch.", prompt)
        self.assertIn("Phàm Nhân Tu Tiên", prompt)
        self.assertIn("<TRANSLATION>...</TRANSLATION>", prompt)


if __name__ == "__main__":
    unittest.main()
