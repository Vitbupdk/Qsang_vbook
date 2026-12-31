"""Unit tests for CJK-aware chunker and TOC line numbering."""

from __future__ import annotations

import unittest
from pathlib import Path

from bridge.chunker import (
    extract_tail_context,
    format_numbered_lines,
    join_chunks,
    normalize_newlines,
    parse_numbered_lines,
    split_chunks,
    split_toc_chunks,
    text_weight,
)


FIXTURES_DIR = Path(__file__).parent / "fixtures"


class TestChunker(unittest.TestCase):
    def test_short_chapter_single_chunk(self) -> None:
        text = "第一章 初入七玄门\n\n韩立抬头望向山门。"
        chunks = split_chunks(text, max_weight=7500)
        self.assertEqual(len(chunks), 1)
        self.assertEqual(join_chunks(chunks), text)

    def test_long_chapter_balanced_and_exact_roundtrip(self) -> None:
        sample = (FIXTURES_DIR / "sample_chapter_zh.txt").read_text(encoding="utf-8")
        # Repeat sample to reach ~8000+ Han chars
        long_text = "\n\n".join([sample.strip()] * 10)
        chunks = split_chunks(long_text, max_weight=5000)
        self.assertGreater(len(chunks), 3)
        for ch in chunks:
            self.assertLessEqual(text_weight(ch.text), 5000)
        reconstructed = join_chunks(chunks)
        self.assertEqual(reconstructed, normalize_newlines(long_text))
        self.assertEqual(reconstructed.count("\n\n"), long_text.count("\n\n"))

    def test_single_long_line_splits_on_cjk_punctuation(self) -> None:
        sentence = "韩立静静站在青石阶前，心中思绪万千，却没有半点退缩之意。"
        huge_line = sentence * 120
        chunks = split_chunks(huge_line, max_weight=1200)
        self.assertGreater(len(chunks), 4)
        for ch in chunks[:-1]:
            self.assertTrue(ch.text.endswith("。"), f"Unexpected cut: {ch.text[-20:]!r}")
        self.assertEqual(join_chunks(chunks), huge_line)

    def test_toc_numbered_lines_roundtrip(self) -> None:
        toc = (FIXTURES_DIR / "sample_toc_zh.txt").read_text(encoding="utf-8").strip()
        lines = toc.split("\n")
        self.assertEqual(len(lines), 20)
        toc_chunks = split_toc_chunks(toc, max_lines=8, max_chars=4000)
        self.assertEqual(len(toc_chunks), 3)
        for chunk in toc_chunks:
            numbered = format_numbered_lines(chunk)
            parsed = parse_numbered_lines(numbered, len(chunk))
            self.assertEqual(parsed, chunk)
        # Missing line must return None
        broken = "[1] Chương 1\n[3] Chương 3"
        self.assertIsNone(parse_numbered_lines(broken, 3))

    def test_extract_tail_context(self) -> None:
        prose = "Câu một. Câu hai! Câu ba? Câu bốn cuối cùng."
        tail = extract_tail_context(prose, max_sentences=2)
        self.assertIn("Câu ba?", tail)
        self.assertIn("Câu bốn cuối cùng.", tail)
        self.assertNotIn("Câu một.", tail)


if __name__ == "__main__":
    unittest.main()
