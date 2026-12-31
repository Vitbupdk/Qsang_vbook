"""HTTP E2E integration tests against real ThreadingHTTPServer on ephemeral port."""

from __future__ import annotations

import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from bridge.backends.mock import MockBackend
from bridge.config import load_config
from bridge.server import create_server


FIXTURES_DIR = Path(__file__).parent / "fixtures"


class TestBridgeE2E(unittest.TestCase):
    def _make_server(self, auth_token: str = "", mock_cfg: dict | None = None):
        tmp = tempfile.TemporaryDirectory()
        db_path = str(Path(tmp.name) / "bridge.db")
        cfg = load_config(port=0, db_path=db_path, auth_token=auth_token)
        cfg.raw["translation"]["default_profile"] = "mock"
        mock = MockBackend(mock_cfg or {"enabled": True})
        srv = create_server(cfg, host="127.0.0.1", port=0, backends={"mock": mock})
        port = srv.server_address[1]
        thread = threading.Thread(target=srv.serve_forever, daemon=True)
        thread.start()
        return tmp, srv, mock, f"http://127.0.0.1:{port}"

    def _req(
        self,
        url: str,
        method: str = "GET",
        body: dict | None = None,
        token: str | None = None,
    ) -> tuple[int, dict]:
        headers = {"Accept": "application/json"}
        data = None
        if body is not None:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if token is not None:
            headers["X-Bridge-Token"] = token
        req = urllib.request.Request(url=url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            code = exc.code
            payload = json.loads(exc.read().decode("utf-8"))
            exc.close()
            return code, payload

    def test_full_flow_cache_glossary_bypass_repair_and_delete(self) -> None:
        tmp, srv, mock, base = self._make_server(
            mock_cfg={"enabled": True, "inject_han_once": "古老青铜石碑"}
        )
        try:
            # 1. Health, models, styles
            st, health = self._req(f"{base}/health")
            self.assertEqual(st, 200)
            self.assertTrue(health["ok"])
            self.assertEqual(health["journal_mode"], "wal")

            st, models = self._req(f"{base}/models")
            self.assertEqual(st, 200)
            self.assertTrue(any(m["id"] == "mock" for m in models["models"]))

            st, styles = self._req(f"{base}/styles")
            self.assertEqual(st, 200)
            self.assertGreaterEqual(len(styles["styles"]), 13)

            # 2. Upload glossary for book_test_01
            gloss_items = json.loads(
                (FIXTURES_DIR / "sample_glossary.json").read_text(encoding="utf-8")
            )
            st, put_res = self._req(
                f"{base}/glossary/book_test_01",
                method="PUT",
                body={"mode": "replace", "items": gloss_items},
            )
            self.assertEqual(st, 200)
            self.assertEqual(put_res["upserted"], len(gloss_items))

            # 3. First translate (cache miss + Han repair pass triggered)
            chapter = (FIXTURES_DIR / "sample_chapter_zh.txt").read_text(encoding="utf-8")
            payload = {
                "text": chapter,
                "from": "zh-CN",
                "to": "vi",
                "source": "chapterContent",
                "model": "mock",
                "style": "huyen-huyen",
                "book": {"id": "book_test_01", "title": "Phàm Nhân Tu Tiên", "author": "Vong Ngữ"},
                "book_glossary": [],
                "bypass_cache": False,
            }
            st, t1 = self._req(f"{base}/translate", method="POST", body=payload)
            self.assertEqual(st, 200)
            self.assertTrue(t1["ok"])
            self.assertFalse(t1["cached"])
            self.assertIn("Hàn Lập", t1["text"])
            self.assertIn("Trúc Cơ kỳ", t1["text"])
            self.assertIn("Thất Huyền Môn", t1["text"])
            self.assertEqual(t1["text"].count("\n\n"), chapter.count("\n\n"))
            self.assertEqual(t1["meta"]["repaired_han"], 1)
            self.assertEqual(mock.repair_call_count, 1)
            self.assertEqual(mock.call_count, 1)

            # 4. Second translate (cache hit)
            st, t2 = self._req(f"{base}/translate", method="POST", body=payload)
            self.assertEqual(st, 200)
            self.assertTrue(t2["cached"])
            self.assertEqual(t2["text"], t1["text"])
            self.assertEqual(mock.call_count, 1)

            # 5. Bypass cache forces fresh call
            bypass_payload = dict(payload, bypass_cache=True)
            st, t3 = self._req(f"{base}/translate", method="POST", body=bypass_payload)
            self.assertEqual(st, 200)
            self.assertFalse(t3["cached"])
            self.assertEqual(mock.call_count, 2)

            # 6. Delete book cache -> next translate misses again
            st, del_res = self._req(f"{base}/cache?book_id=book_test_01", method="DELETE")
            self.assertEqual(st, 200)
            self.assertEqual(del_res["deleted"], 1)

            st, t4 = self._req(f"{base}/translate", method="POST", body=payload)
            self.assertEqual(st, 200)
            self.assertFalse(t4["cached"])
            self.assertEqual(mock.call_count, 3)

            # 7. TOC translation preserves exact line count
            toc = (FIXTURES_DIR / "sample_toc_zh.txt").read_text(encoding="utf-8").strip()
            st, toc_res = self._req(
                f"{base}/translate",
                method="POST",
                body={
                    "text": toc,
                    "from": "zh-CN",
                    "to": "vi",
                    "source": "tableOfContent",
                    "model": "mock",
                    "style": "huyen-huyen",
                    "book": {"id": "book_test_01"},
                },
            )
            self.assertEqual(st, 200)
            self.assertEqual(len(toc_res["text"].split("\n")), len(toc.split("\n")))
            self.assertIn("Thất Huyền Môn", toc_res["text"])
        finally:
            srv.shutdown()
            srv.server_close()
            srv.storage.close()
            tmp.cleanup()

    def test_auth_token_enforcement(self) -> None:
        tmp, srv, _mock, base = self._make_server(auth_token="my-secret-token")
        try:
            # /health allowed without token by default
            st, _ = self._req(f"{base}/health")
            self.assertEqual(st, 200)

            # Missing or wrong token on /models and /translate -> 401
            st, _ = self._req(f"{base}/models")
            self.assertEqual(st, 401)
            st, _ = self._req(f"{base}/models", token="wrong")
            self.assertEqual(st, 401)
            st, _ = self._req(
                f"{base}/translate",
                method="POST",
                body={"text": "韩立", "model": "mock"},
                token="wrong",
            )
            self.assertEqual(st, 401)

            # Valid token -> 200
            st, res = self._req(f"{base}/models", token="my-secret-token")
            self.assertEqual(st, 200)
            self.assertTrue(res["ok"])
        finally:
            srv.shutdown()
            srv.server_close()
            srv.storage.close()
            tmp.cleanup()

    def test_inflight_request_coalescing(self) -> None:
        tmp, srv, mock, base = self._make_server(
            mock_cfg={"enabled": True, "delay_sec": 0.25}
        )
        try:
            body = {
                "text": "韩立抬头望向七玄门山门，心中微微一惊。",
                "from": "zh-CN",
                "to": "vi",
                "source": "chapterContent",
                "model": "mock",
                "style": "huyen-huyen",
                "book": {"id": "book_coalesce"},
            }
            with ThreadPoolExecutor(max_workers=3) as pool:
                futs = [
                    pool.submit(self._req, f"{base}/translate", "POST", body)
                    for _ in range(3)
                ]
                results = [f.result() for f in futs]

            for status, res in results:
                self.assertEqual(status, 200)
                self.assertTrue(res["ok"])
            self.assertEqual(mock.call_count, 1)
            cached_flags = [res["cached"] for _, res in results]
            self.assertEqual(cached_flags.count(False), 1)
            self.assertEqual(cached_flags.count(True), 2)
        finally:
            srv.shutdown()
            srv.server_close()
            srv.storage.close()
            tmp.cleanup()


if __name__ == "__main__":
    unittest.main()
