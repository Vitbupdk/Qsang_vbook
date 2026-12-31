"""Unit and HTTP E2E tests for book_profiles, profiler, and analyze/profile endpoints."""

from __future__ import annotations

import json
import tempfile
import threading
import unittest
import urllib.request
from pathlib import Path

from bridge.backends.mock import MockBackend
from bridge.config import load_config
from bridge.profiler import parse_book_analysis_response
from bridge.server import create_server
from bridge.storage import BridgeStorage


def _http_json(url: str, method: str = "GET", payload: dict | None = None) -> tuple[int, dict]:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url=url, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


class TestBookProfiler(unittest.TestCase):
    def test_storage_book_profile_crud(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            storage = BridgeStorage(Path(tmpdir) / "bridge.db")
            try:
                self.assertIsNone(storage.get_book_profile("b1"))
                self.assertEqual(storage.summary_counts()["book_profiles"], 0)

                saved = storage.upsert_book_profile(
                    "b1",
                    title="凡人修仙传",
                    author="忘语",
                    suggested_style="huyen-huyen",
                    book_prompt="Xưng hô cổ trang chuẩn.",
                    summary="Hàn Lập tu tiên.",
                    source_chapters=3,
                    model_used="antigravity-pro (pro)",
                )
                self.assertEqual(saved["book_id"], "b1")
                self.assertEqual(storage.summary_counts()["book_profiles"], 1)

                loaded = storage.get_book_profile("b1")
                assert loaded is not None
                self.assertEqual(loaded["suggested_style"], "huyen-huyen")
                self.assertEqual(loaded["book_prompt"], "Xưng hô cổ trang chuẩn.")
                self.assertEqual(loaded["source_chapters"], 3)

                deleted = storage.delete_book_profile("b1")
                self.assertEqual(deleted, 1)
                self.assertIsNone(storage.get_book_profile("b1"))
                self.assertEqual(storage.summary_counts()["book_profiles"], 0)
            finally:
                storage.close()

    def test_parse_book_analysis_response_variants(self) -> None:
        raw_plain = json.dumps(
            {
                "suggested_style": "huyen-huyen",
                "summary": "Truyện tu tiên cổ điển.",
                "book_prompt": "Dịch chuẩn Hán Việt.",
                "glossary": [
                    {"src": "韩立", "dst": "Hàn Lập", "kind": "person", "note": "nam chính"},
                    {"src": "韩立", "dst": "Hàn Lập Trùng", "kind": "person"},
                    {"src": "same", "dst": "same", "kind": "term"},
                    {"src": "筑基期", "dst": "Trúc Cơ kỳ", "kind": "unknown_kind"},
                ],
            },
            ensure_ascii=False,
        )
        parsed = parse_book_analysis_response(raw_plain)
        self.assertEqual(parsed["suggested_style"], "huyen-huyen")
        self.assertEqual(len(parsed["glossary"]), 2)
        self.assertEqual(parsed["glossary"][0]["dst"], "Hàn Lập")
        self.assertEqual(parsed["glossary"][1]["kind"], "term")

        raw_wrapped = (
            "Văn bản thừa\n<TRANSLATION>\n```json\n"
            + json.dumps(
                {
                    "suggested_style": "invalid-style",
                    "summary": "Tóm tắt",
                    "book_prompt": "Prompt ok",
                    "glossary": [],
                },
                ensure_ascii=False,
            )
            + "\n```\n</TRANSLATION>"
        )
        parsed_wrap = parse_book_analysis_response(raw_wrapped)
        self.assertEqual(parsed_wrap["suggested_style"], "")
        self.assertEqual(parsed_wrap["book_prompt"], "Prompt ok")

        with self.assertRaises(ValueError):
            parse_book_analysis_response('{"suggested_style":"tu-nhien","book_prompt":"","glossary":[]}')

        with self.assertRaises(ValueError):
            parse_book_analysis_response("not json at all")

    def test_analyze_profile_and_translate_e2e(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            cfg = load_config(port=0, db_path=str(Path(tmpdir) / "bridge.db"))
            cfg.raw["translation"]["default_profile"] = "mock"
            cfg.raw["translation"]["profiler_profile"] = "mock"
            mock_backend = MockBackend({"enabled": True})
            srv = create_server(cfg, host="127.0.0.1", port=0, backends={"mock": mock_backend})
            port = srv.server_address[1]
            base = f"http://127.0.0.1:{port}"
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                # 1. Analyze book with mock high-tier model
                code, res = _http_json(
                    f"{base}/books/book_01/analyze",
                    method="POST",
                    payload={
                        "model": "mock",
                        "mode": "merge",
                        "title": "凡人修仙传",
                        "author": "忘语",
                        "description": "韩立踏入七玄门，拜墨大夫为师。",
                        "toc_titles": ["第一章 初入七玄门", "第二章 炼气期"],
                        "sample_chapters": [
                            {
                                "position": 0,
                                "title": "第一章 初入七玄门",
                                "content": "韩立抬头望向七玄门山门，墨大夫微笑点头，筑基期之路漫长。",
                            }
                        ],
                    },
                )
                self.assertEqual(code, 200)
                self.assertTrue(res["ok"])
                self.assertEqual(res["profile"]["suggested_style"], "huyen-huyen")
                self.assertGreaterEqual(res["glossary_total"], 3)

                # 2. Fetch profile
                code, prof = _http_json(f"{base}/books/book_01/profile")
                self.assertEqual(code, 200)
                self.assertIsNotNone(prof["profile"])
                self.assertEqual(prof["glossary_count"], res["glossary_total"])
                book_prompt = prof["profile"]["book_prompt"]

                # 3. Translate next chapter using flash/mock; verify book_prompt & glossary injected
                code, tr1 = _http_json(
                    f"{base}/translate",
                    method="POST",
                    payload={
                        "text": "韩立在七玄门突破筑基期。",
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "mock",
                        "style": "huyen-huyen",
                        "book": {"id": "book_01", "title": "凡人修仙传"},
                    },
                )
                self.assertEqual(code, 200)
                self.assertFalse(tr1["cached"])
                self.assertTrue(tr1["meta"]["book_profile_used"])
                self.assertIn(book_prompt, mock_backend.last_system_prompt)
                self.assertIn("Hàn Lập", tr1["text"])
                self.assertIn("Thất Huyền Môn", tr1["text"])
                self.assertIn("Trúc Cơ kỳ", tr1["text"])

                # 4. Update book_prompt via PUT; same text should miss cache (cache key changed)
                code, upd = _http_json(
                    f"{base}/books/book_01/profile",
                    method="PUT",
                    payload={"book_prompt": "Quy tắc mới: xưng hô cực kỳ nghiêm cẩn."},
                )
                self.assertEqual(code, 200)
                self.assertEqual(upd["profile"]["book_prompt"], "Quy tắc mới: xưng hô cực kỳ nghiêm cẩn.")

                code, tr2 = _http_json(
                    f"{base}/translate",
                    method="POST",
                    payload={
                        "text": "韩立在七玄门突破筑基期。",
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "mock",
                        "style": "huyen-huyen",
                        "book": {"id": "book_01", "title": "凡人修仙传"},
                    },
                )
                self.assertEqual(code, 200)
                self.assertFalse(tr2["cached"])
                self.assertIn("Quy tắc mới: xưng hô cực kỳ nghiêm cẩn.", mock_backend.last_system_prompt)

                # 5. Delete profile + glossary
                code, d_res = _http_json(
                    f"{base}/books/book_01/profile?with_glossary=true",
                    method="DELETE",
                )
                self.assertEqual(code, 200)
                self.assertEqual(d_res["deleted_profile"], 1)
                self.assertGreaterEqual(d_res["deleted_glossary"], 3)

                code, after = _http_json(f"{base}/books/book_01/profile")
                self.assertEqual(code, 200)
                self.assertIsNone(after["profile"])
                self.assertEqual(after["glossary_count"], 0)
            finally:
                srv.shutdown()
                srv.server_close()
                srv.storage.close()


if __name__ == "__main__":
    unittest.main()
