"""Tests for background auto-prefetch (/translate prefetch_items, /prefetch, coalescing)."""

from __future__ import annotations

import json
import tempfile
import threading
import time
import unittest
import urllib.request
from pathlib import Path

from bridge.backends.mock import MockBackend
from bridge.config import load_config
from bridge.orchestrator import TranslationOrchestrator
from bridge.server import BridgeHTTPServer
from bridge.storage import BridgeStorage


class _SlowMockBackend(MockBackend):
    def __init__(self, config: dict | None = None, delay_sec: float = 0.25) -> None:
        super().__init__(config)
        self.delay_sec = delay_sec
        self.call_count = 0
        self.call_lock = threading.Lock()

    def translate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        timeout_sec: float,
        glossary: list[dict] | None = None,
        mode: str = "translate",
    ) -> str:
        with self.call_lock:
            self.call_count += 1
        time.sleep(self.delay_sec)
        return super().translate(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            model=model,
            timeout_sec=timeout_sec,
            glossary=glossary,
            mode=mode,
        )


class TestPrefetch(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        cfg_path = Path(self.tmpdir.name) / "config.json"
        cfg_data = {
            "server": {
                "host": "127.0.0.1",
                "port": 0,
                "auth_token": "",
                "request_deadline_sec": 30,
            },
            "storage": {
                "db_path": str(Path(self.tmpdir.name) / "bridge.db"),
                "max_cache_entries": 200,
            },
            "translation": {
                "default_profile": "mock",
                "default_style": "huyen-huyen",
                "repair_remaining_han": False,
                "max_retries": 0,
                "parallel_chunks": 1,
            },
            "backends": {"mock": {"enabled": True}},
            "profiles": [
                {
                    "id": "mock",
                    "name": "Mock",
                    "backend": "mock",
                    "model": "mock-v1",
                }
            ],
        }
        cfg_path.write_text(json.dumps(cfg_data), encoding="utf-8")
        self.config = load_config(cfg_path)
        self.storage = BridgeStorage(self.config.storage["db_path"], max_cache_entries=200)
        self.backend = _SlowMockBackend({"enabled": True}, delay_sec=0.12)
        self.orchestrator = TranslationOrchestrator(
            self.config, self.storage, backends={"mock": self.backend}
        )
        self.server = BridgeHTTPServer(
            ("127.0.0.1", 0), self.config, self.storage, self.orchestrator
        )
        self.port = self.server.server_address[1]
        self.base = f"http://127.0.0.1:{self.port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.storage.close()
        self.tmpdir.cleanup()

    def _req(self, method: str, path: str, body: dict | None = None) -> tuple[int, dict]:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
        headers = {"Content-Type": "application/json"} if data is not None else {}
        req = urllib.request.Request(self.base + path, data=data, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read().decode("utf-8"))

    def test_translate_triggers_background_prefetch_and_forces_no_bypass(self) -> None:
        ch1 = "第一章：开端。韩立走进了七玄门的山门，心中暗自警惕。"
        ch2 = "第二章：灵根测试。墨大夫微笑着让韩立伸出右手。"
        ch3 = "第三章：入门修行。夜色深沉，韩立盘膝坐在简陋木屋中。"

        # Pre-cache ch2 to prove prefetch skips cached items even when current req uses bypass_cache=True
        st, r2_pre = self._req(
            "POST",
            "/translate",
            {"text": ch2, "from": "zh-CN", "to": "vi", "model": "mock", "book": {"id": "b1"}},
        )
        self.assertEqual(st, 200)
        self.assertFalse(r2_pre["cached"])
        ch2_calls = self.backend.call_count
        self.assertGreaterEqual(ch2_calls, 1)

        t0 = time.monotonic()
        st, r1 = self._req(
            "POST",
            "/translate",
            {
                "text": ch1,
                "from": "zh-CN",
                "to": "vi",
                "model": "mock",
                "book": {"id": "b1"},
                "bypass_cache": True,
                "prefetch_items": [
                    {"text": ch2, "source": "chapterContent"},
                    {"text": ch3, "source": "chapterContent"},
                ],
            },
        )
        self.assertEqual(st, 200)
        self.assertFalse(r1["cached"])
        # Response returned after ch1 without waiting for ch3
        elapsed_ms = (time.monotonic() - t0) * 1000
        self.assertLess(elapsed_ms, 800)

        # Wait for background prefetch worker to finish ch3
        deadline = time.monotonic() + 5.0
        while time.monotonic() < deadline:
            st_h, health = self._req("GET", "/health")
            self.assertEqual(st_h, 200)
            if health["stats"]["prefetch_pending"] == 0 and health["stats"]["cache_entries"] >= 3:
                break
            time.sleep(0.05)

        calls_after_prefetch = self.backend.call_count
        self.assertEqual(health["stats"]["cache_entries"], 3)
        # Re-requesting ch2 and ch3 must both hit cache (0 additional backend calls)
        st2, r2_hit = self._req(
            "POST",
            "/translate",
            {"text": ch2, "from": "zh-CN", "to": "vi", "model": "mock", "book": {"id": "b1"}},
        )
        st3, r3_hit = self._req(
            "POST",
            "/translate",
            {"text": ch3, "from": "zh-CN", "to": "vi", "model": "mock", "book": {"id": "b1"}},
        )
        self.assertEqual(st2, 200)
        self.assertEqual(st3, 200)
        self.assertTrue(r2_hit["cached"])
        self.assertTrue(r3_hit["cached"])
        self.assertEqual(r2_hit["meta"]["elapsed_ms"], 0)
        self.assertEqual(r3_hit["meta"]["elapsed_ms"], 0)
        self.assertEqual(self.backend.call_count, calls_after_prefetch)

    def test_prefetch_endpoint_and_inflight_coalescing(self) -> None:
        ch_slow = "第四章：秘境试炼。青铜大门缓缓开启，灵气扑面而来。"
        st, pf = self._req(
            "POST",
            "/prefetch",
            {
                "from": "zh-CN",
                "to": "vi",
                "model": "mock",
                "book": {"id": "b2"},
                "items": [{"text": ch_slow}],
            },
        )
        self.assertEqual(st, 202)
        self.assertTrue(pf["ok"])
        self.assertEqual(pf["queued"], 1)
        self.assertEqual(pf["skipped_cached"], 0)

        # Immediately send live request for same chapter: should coalesce into 1 backend call
        time.sleep(0.02)
        calls_before = self.backend.call_count
        st2, live = self._req(
            "POST",
            "/translate",
            {"text": ch_slow, "from": "zh-CN", "to": "vi", "model": "mock", "book": {"id": "b2"}},
        )
        self.assertEqual(st2, 200)
        self.assertTrue(live["cached"])
        self.assertTrue(live["meta"].get("coalesced"))
        self.assertLessEqual(self.backend.call_count - calls_before, 1)


if __name__ == "__main__":
    unittest.main()
