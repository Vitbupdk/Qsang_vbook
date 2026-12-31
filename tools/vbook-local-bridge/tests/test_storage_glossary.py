"""Unit tests for SQLite WAL cache, LRU eviction and 3-tier glossary."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from bridge.glossary import (
    GLOBAL_BOOK_ID,
    GlossaryEngine,
    compute_glossary_hash,
    parse_name_txt,
)
from bridge.orchestrator import compute_cache_key
from bridge.storage import BridgeStorage


class TestStorageGlossary(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self._tmp.name) / "bridge.db"
        self.storage = BridgeStorage(self.db_path, max_cache_entries=10)
        self.glossary = GlossaryEngine(self.storage, max_terms=100)

    def tearDown(self) -> None:
        self.storage.close()
        self._tmp.cleanup()

    def test_wal_mode_enabled(self) -> None:
        self.assertEqual(self.storage.get_journal_mode(), "wal")

    def test_cache_hit_miss_and_book_delete_isolation(self) -> None:
        k1 = "a" * 64
        k2 = "b" * 64
        self.storage.put_cache(
            cache_key=k1,
            book_id="book_1",
            source_type="chapterContent",
            src_lang="zh-CN",
            dst_lang="vi",
            backend="mock",
            model_id="mock-v1",
            style_id="huyen-huyen",
            glossary_hash="g1",
            prompt_version="v1",
            src_chars=100,
            translated_text="Bản dịch sách 1",
        )
        self.storage.put_cache(
            cache_key=k2,
            book_id="book_2",
            source_type="chapterContent",
            src_lang="zh-CN",
            dst_lang="vi",
            backend="mock",
            model_id="mock-v1",
            style_id="huyen-huyen",
            glossary_hash="g1",
            prompt_version="v1",
            src_chars=100,
            translated_text="Bản dịch sách 2",
        )
        hit = self.storage.get_cache(k1)
        self.assertIsNotNone(hit)
        self.assertEqual(hit["translated_text"], "Bản dịch sách 1")
        self.assertEqual(hit["hit_count"], 1)

        deleted = self.storage.delete_cache(book_id="book_1")
        self.assertEqual(deleted, 1)
        self.assertIsNone(self.storage.get_cache(k1))
        self.assertIsNotNone(self.storage.get_cache(k2))

    def test_glossary_tier_precedence_and_cache_key_stability(self) -> None:
        # Global tier
        self.storage.upsert_glossary(
            GLOBAL_BOOK_ID,
            [
                {"src": "筑基期", "dst": "Trúc Cơ Kỳ (global)", "kind": "realm"},
                {"src": "韩立", "dst": "Hàn Lập (global)", "kind": "person"},
                {"src": "不存在的词", "dst": "Không có", "kind": "term"},
            ],
        )
        # Book tier overrides global
        self.storage.upsert_glossary(
            "book_1",
            [
                {"src": "韩立", "dst": "Hàn Lập (book)", "kind": "person"},
                {"src": "筑基期", "dst": "Trúc Cơ kỳ", "kind": "realm"},
            ],
        )
        # Payload overrides book
        payload = [{"src": "韩立", "dst": "Hàn Lập", "kind": "person"}]

        text = "韩立终于突破筑基期。"
        matched1, hash1 = self.glossary.resolve_for_text(
            book_id="book_1", text=text, payload_glossary=payload
        )
        by_src = {e["src"]: e["dst"] for e in matched1}
        self.assertEqual(by_src["韩立"], "Hàn Lập")
        self.assertEqual(by_src["筑基期"], "Trúc Cơ kỳ")
        self.assertNotIn("不存在的词", by_src)

        key1 = compute_cache_key(
            prompt_version="v1",
            normalized_text=text,
            src_lang="zh-CN",
            dst_lang="vi",
            source_type="chapterContent",
            resolved_backend="mock",
            resolved_model="mock-v1",
            style_id="huyen-huyen",
            custom_instruction="",
            glossary_hash=hash1,
        )

        # Updating a term NOT present in text must keep hash and cache key identical
        self.storage.upsert_glossary(
            "book_1", [{"src": "不存在的词", "dst": "Đổi giá trị", "kind": "term"}]
        )
        _, hash2 = self.glossary.resolve_for_text(
            book_id="book_1", text=text, payload_glossary=payload
        )
        self.assertEqual(hash1, hash2)

        # Updating a term PRESENT in text must change hash and cache key
        self.storage.upsert_glossary(
            "book_1", [{"src": "筑基期", "dst": "Trúc Cơ Cảnh", "kind": "realm"}]
        )
        _, hash3 = self.glossary.resolve_for_text(
            book_id="book_1", text=text, payload_glossary=payload
        )
        self.assertNotEqual(hash1, hash3)
        key3 = compute_cache_key(
            prompt_version="v1",
            normalized_text=text,
            src_lang="zh-CN",
            dst_lang="vi",
            source_type="chapterContent",
            resolved_backend="mock",
            resolved_model="mock-v1",
            style_id="huyen-huyen",
            custom_instruction="",
            glossary_hash=hash3,
        )
        self.assertNotEqual(key1, key3)

    def test_lru_eviction(self) -> None:
        # max_cache_entries=10
        for i in range(14):
            self.storage.put_cache(
                cache_key=f"k{i:02d}",
                book_id="book_lru",
                source_type="chapterContent",
                src_lang="zh-CN",
                dst_lang="vi",
                backend="mock",
                model_id="mock-v1",
                style_id="huyen-huyen",
                glossary_hash="gh",
                prompt_version="v1",
                src_chars=50,
                translated_text=f"txt {i}",
            )
        stats = self.storage.cache_stats()
        self.assertLessEqual(stats["total_entries"], 10)
        # Oldest key should be evicted while newest remains
        self.assertIsNone(self.storage.get_cache("k00"))
        self.assertIsNotNone(self.storage.get_cache("k13"))

    def test_parse_name_txt(self) -> None:
        raw = "# comment\n韩立=Hàn Lập\n七玄门=Thất Huyền Môn/Cửa Thất Huyền\n张铁\tTrương Thiết\n"
        items = parse_name_txt(raw, kind="person")
        self.assertEqual(len(items), 3)
        self.assertEqual(items[1]["dst"], "Thất Huyền Môn")
        self.assertNotEqual(compute_glossary_hash(items), compute_glossary_hash([]))


if __name__ == "__main__":
    unittest.main()
