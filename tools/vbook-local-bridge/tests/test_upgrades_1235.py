"""Tests for upgrades #1 (env auto-reload & hook), #2 (local Hán–Việt repair), #3 (rolling glossary), #5 (Smart Router)."""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
import threading
import unittest
import urllib.request
from pathlib import Path
from unittest import mock

from bridge.backends import BackendError
from bridge.backends.antigravity import AntigravityBackend
from bridge.backends.mock import MockBackend
from bridge.config import load_config
from bridge.hanviet import han_to_viet_phrase, load_hanviet_dict, local_repair_han
from bridge.profiler import parse_rolling_glossary_response
from bridge.server import create_server
from bridge.validator import is_complex_chinese_chunk


def _http_json(url: str, method: str = "GET", payload: dict | None = None) -> tuple[int, dict]:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url=url, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


class TestUpgrades1235(unittest.TestCase):
    def test_01_antigravity_prefers_env_file_and_sync_hook(self) -> None:
        hook_script = Path(__file__).resolve().parent.parent / "scripts" / "sync_agy_env_hook.py"
        with tempfile.TemporaryDirectory() as tmpdir:
            env_file = Path(tmpdir) / "data" / "antigravity_env.json"
            # Run SessionStart hook script to write env_file
            hook_env = dict(os.environ)
            hook_env["ANTIGRAVITY_LS_ADDRESS"] = "localhost:51111"
            hook_env["ANTIGRAVITY_CSRF_TOKEN"] = "fresh-csrf-token"
            proc = subprocess.run(
                ["python3", str(hook_script), str(env_file)],
                env=hook_env,
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertEqual(proc.stdout.strip(), "{}")
            self.assertTrue(env_file.is_file())
            saved = json.loads(env_file.read_text(encoding="utf-8"))
            self.assertEqual(saved["ls_address"], "localhost:51111")
            self.assertEqual(saved["csrf_token"], "fresh-csrf-token")

            # Backend must prefer env_file over stale os.environ
            with mock.patch.dict(
                os.environ,
                {"TEST_STALE_ADDR": "localhost:11111", "TEST_STALE_CSRF": "stale-token"},
                clear=False,
            ):
                backend = AntigravityBackend(
                    {
                        "enabled": True,
                        "ls_address_env": "TEST_STALE_ADDR",
                        "csrf_token_env": "TEST_STALE_CSRF",
                        "env_file": str(env_file),
                    }
                )
                addr, csrf = backend._resolve_env()
                self.assertEqual(addr, "http://localhost:51111")
                self.assertEqual(csrf, "fresh-csrf-token")

    def test_02_hanviet_dictionary_and_local_repair(self) -> None:
        hv = load_hanviet_dict()
        self.assertGreater(len(hv), 10000)
        self.assertEqual(han_to_viet_phrase("韩立"), "hàn lập")
        self.assertEqual(han_to_viet_phrase("天道", capitalize_first=True), "Thiên Đạo")

        repaired, cnt, remaining = local_repair_han(
            "Hắn rút 飞剑 ra chém về phía 天道, rồi hét lên: 筑基!",
            glossary=[{"src": "飞剑", "dst": "phi kiếm"}],
            max_span_len=4,
        )
        self.assertEqual(remaining, 0)
        self.assertGreaterEqual(cnt, 3)
        self.assertIn("phi kiếm", repaired)
        self.assertIn("thiên đạo", repaired.lower())
        self.assertIn("trúc cơ", repaired.lower())

    def test_02b_orchestrator_skips_llm_repair_when_local_fixes_all(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            cfg = load_config(port=0, db_path=str(Path(tmpdir) / "bridge.db"))
            cfg.raw["translation"]["default_profile"] = "mock"
            mock_backend = MockBackend({"enabled": True, "inject_han_once": "天道"})
            srv = create_server(cfg, host="127.0.0.1", port=0, backends={"mock": mock_backend})
            port = srv.server_address[1]
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                code, res = _http_json(
                    f"http://127.0.0.1:{port}/translate",
                    method="POST",
                    payload={
                        "text": "韩立抬头望向山门。",
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "mock",
                        "style": "huyen-huyen",
                    },
                )
                self.assertEqual(code, 200)
                self.assertEqual(mock_backend.repair_call_count, 0)
                self.assertGreaterEqual(res["meta"]["local_repaired_han"], 1)
                self.assertEqual(res["meta"]["llm_repaired_han"], 0)
                self.assertIn("thiên đạo", res["text"].lower())
            finally:
                srv.shutdown()
                srv.server_close()
                srv.storage.close()

    def test_03_rolling_glossary_merges_without_overwriting_profile(self) -> None:
        parsed_empty = parse_rolling_glossary_response('{"glossary": []}')
        self.assertEqual(parsed_empty, [])

        with tempfile.TemporaryDirectory() as tmpdir:
            cfg = load_config(port=0, db_path=str(Path(tmpdir) / "bridge.db"))
            cfg.raw["translation"]["default_profile"] = "mock"
            cfg.raw["translation"]["profiler_profile"] = "mock"
            cfg.raw["translation"]["rolling_glossary_profile"] = "mock"
            mock_backend = MockBackend({"enabled": True})
            srv = create_server(cfg, host="127.0.0.1", port=0, backends={"mock": mock_backend})
            port = srv.server_address[1]
            base = f"http://127.0.0.1:{port}"
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                # Build initial profile + glossary
                code, r1 = _http_json(
                    f"{base}/books/b_roll/analyze",
                    method="POST",
                    payload={
                        "model": "mock",
                        "mode": "merge",
                        "title": "凡人修仙传",
                        "sample_chapters": [{"title": "Ch1", "content": "韩立踏入七玄门。"}],
                    },
                )
                self.assertEqual(code, 200)
                orig_prompt = r1["profile"]["book_prompt"]
                # Customize prompt to verify rolling_glossary does NOT touch it
                _http_json(
                    f"{base}/books/b_roll/profile",
                    method="PUT",
                    payload={"book_prompt": "PROMPT_GOC_GIU_NGUYEN"},
                )
                self.assertNotEqual(orig_prompt, "PROMPT_GOC_GIU_NGUYEN")

                # Run rolling glossary on later chapter with new entities
                code, r2 = _http_json(
                    f"{base}/books/b_roll/analyze",
                    method="POST",
                    payload={
                        "model": "mock",
                        "mode": "rolling_glossary",
                        "sample_chapters": [
                            {"title": "Ch120", "content": "韩立来到天南大陆的黄枫谷，修炼结丹期。"}
                        ],
                    },
                )
                self.assertEqual(code, 200)
                self.assertEqual(r2["mode"], "rolling_glossary")
                self.assertEqual(r2["profile"]["book_prompt"], "PROMPT_GOC_GIU_NGUYEN")
                new_srcs = {it["src"] for it in r2["glossary_items"]}
                self.assertIn("黄枫谷", new_srcs)
                self.assertIn("天南大陆", new_srcs)
                self.assertNotIn("韩立", new_srcs)
                self.assertGreater(r2["glossary_total"], r1["glossary_total"])
            finally:
                srv.shutdown()
                srv.server_close()
                srv.storage.close()

    def test_05_complexity_detector_and_smart_router_escalation(self) -> None:
        poem = "云深不知处，\n风过松涛声。\n剑气破苍穹，\n仙路万里明。"
        is_c, reason = is_complex_chinese_chunk(poem)
        self.assertTrue(is_c)
        self.assertEqual(reason, "classical_poetry")

        classical = "夫天下之大，其道之所在也，岂凡人所能知乎？然有志之士，必求之矣，盖非恒心者不可成也。"
        is_cp, reason_cp = is_complex_chinese_chunk(classical)
        self.assertTrue(is_cp)
        self.assertEqual(reason_cp, "classical_prose")

        with tempfile.TemporaryDirectory() as tmpdir:
            cfg = load_config(port=0, db_path=str(Path(tmpdir) / "bridge.db"))
            cfg.raw["profiles"].extend(
                [
                    {"id": "m-fast", "name": "Fast", "backend": "mock", "model": "mock-fast"},
                    {"id": "m-esc", "name": "Esc", "backend": "mock", "model": "mock-esc"},
                    {"id": "m-high", "name": "High", "backend": "mock", "model": "mock-high"},
                    {
                        "id": "m-smart",
                        "name": "Smart",
                        "backend": "smart",
                        "model": "smart-v1",
                        "fast_profile": "m-fast",
                        "escalate_profile": "m-esc",
                        "high_profile": "m-high",
                    },
                ]
            )
            mock_backend = MockBackend({"enabled": True})
            srv = create_server(cfg, host="127.0.0.1", port=0, backends={"mock": mock_backend})
            port = srv.server_address[1]
            base = f"http://127.0.0.1:{port}"
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                # Case A: simple prose stays on fast model
                mock_backend.called_models.clear()
                code, r_fast = _http_json(
                    f"{base}/translate",
                    method="POST",
                    payload={
                        "text": "韩立抬头望向山门。",
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "m-smart",
                        "style": "huyen-huyen",
                    },
                )
                self.assertEqual(code, 200)
                self.assertFalse(r_fast["meta"]["escalated"])
                self.assertEqual(r_fast["meta"]["routed_models"], ["mock-fast"])

                # Case B: poetry skips fast and routes directly to escalate
                mock_backend.called_models.clear()
                code, r_poem = _http_json(
                    f"{base}/translate",
                    method="POST",
                    payload={
                        "text": poem,
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "m-smart",
                        "style": "huyen-huyen",
                    },
                )
                self.assertEqual(code, 200)
                self.assertTrue(r_poem["meta"]["escalated"])
                self.assertEqual(r_poem["meta"]["escalation_reason"], "classical_poetry")
                self.assertEqual(r_poem["meta"]["routed_models"], ["mock-esc"])

                # Case C: fast throws error -> escalates to esc -> high if esc fails validation
                mock_backend.called_models.clear()
                mock_backend.fail_once_for_models["mock-fast"] = BackendError(
                    "TEMP_FAIL", "fast failed", retryable=False
                )
                mock_backend.output_override_by_model["mock-esc"] = "lặp lại đoạn văn bị lỗi rất dài này khiến hệ thống phát hiện " * 6
                code, r_high = _http_json(
                    f"{base}/translate",
                    method="POST",
                    payload={
                        "text": "韩立在七玄门修炼功法准备突破筑基期。",
                        "from": "zh-CN",
                        "to": "vi",
                        "source": "chapterContent",
                        "model": "m-smart",
                        "style": "huyen-huyen",
                    },
                )
                self.assertEqual(code, 200)
                self.assertTrue(r_high["meta"]["escalated"])
                self.assertEqual(r_high["meta"]["routed_models"], ["mock-fast", "mock-esc", "mock-high"])
            finally:
                srv.shutdown()
                srv.server_close()
                srv.storage.close()


if __name__ == "__main__":
    unittest.main()
