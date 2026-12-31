"""Unit tests for Gemini, OpenAI-compat and Antigravity backend adapters using local HTTP mocks."""

from __future__ import annotations

import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from bridge.backends import BackendError
from bridge.backends.antigravity import AntigravityBackend
from bridge.backends.gemini import GeminiBackend
from bridge.backends.openai_compat import OpenAICompatBackend


class _LocalMockServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


class TestBackends(unittest.TestCase):
    def _start_server(self, handler_cls: type[BaseHTTPRequestHandler]) -> tuple[_LocalMockServer, str]:
        srv = _LocalMockServer(("127.0.0.1", 0), handler_cls)
        port = srv.server_address[1]
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        return srv, f"http://127.0.0.1:{port}"

    def test_gemini_key_rotation_and_max_tokens(self) -> None:
        calls: list[str] = []

        class GeminiHandler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: object) -> None:
                return

            def do_POST(self) -> None:
                length = int(self.headers.get("Content-Length", "0"))
                _ = self.rfile.read(length)
                calls.append(self.path)
                if "key=k1" in self.path:
                    body = b'{"error":{"message":"rate limit"}}'
                    self.send_response(429)
                elif "key=k2" in self.path:
                    body = json.dumps(
                        {
                            "candidates": [
                                {
                                    "finishReason": "STOP",
                                    "content": {"parts": [{"text": "Hàn Lập bước tới."}]},
                                }
                            ]
                        }
                    ).encode("utf-8")
                    self.send_response(200)
                else:
                    body = json.dumps(
                        {
                            "candidates": [
                                {
                                    "finishReason": "MAX_TOKENS",
                                    "content": {"parts": [{"text": "Bị cắt"}]},
                                }
                            ]
                        }
                    ).encode("utf-8")
                    self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        srv, base_url = self._start_server(GeminiHandler)
        try:
            backend = GeminiBackend(
                {
                    "enabled": True,
                    "api_keys": ["k1", "k2"],
                    "base_url": base_url,
                    "timeout_sec": 5,
                }
            )
            res = backend.translate(
                system_prompt="sys", user_prompt="usr", model="gemini-2.5-flash"
            )
            self.assertEqual(res.text, "Hàn Lập bước tới.")
            self.assertEqual(len(calls), 2)
            self.assertIn("key=k1", calls[0])
            self.assertIn("key=k2", calls[1])

            # Test MAX_TOKENS error
            backend_trunc = GeminiBackend(
                {
                    "enabled": True,
                    "api_keys": ["k3"],
                    "base_url": base_url,
                    "timeout_sec": 5,
                }
            )
            with self.assertRaises(BackendError) as ctx:
                backend_trunc.translate(
                    system_prompt="sys", user_prompt="usr", model="gemini-2.5-flash"
                )
            self.assertEqual(ctx.exception.code, "GEMINI_MAX_TOKENS")
        finally:
            srv.shutdown()
            srv.server_close()

    def test_openai_compat_strips_think_and_handles_length(self) -> None:
        state = {"finish": "stop"}

        class OpenAIHandler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: object) -> None:
                return

            def do_POST(self) -> None:
                length = int(self.headers.get("Content-Length", "0"))
                _ = self.rfile.read(length)
                body = json.dumps(
                    {
                        "choices": [
                            {
                                "finish_reason": state["finish"],
                                "message": {
                                    "content": "<think>đang suy nghĩ dài dòng</think>\nHàn Lập mỉm cười."
                                },
                            }
                        ]
                    }
                ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        srv, base_url = self._start_server(OpenAIHandler)
        try:
            backend = OpenAICompatBackend(
                {
                    "enabled": True,
                    "base_url": base_url,
                    "api_key": "",
                    "timeout_sec": 5,
                }
            )
            self.assertEqual(backend.status(), "ready")
            res = backend.translate(
                system_prompt="sys", user_prompt="usr", model="local-model"
            )
            self.assertEqual(res.text, "Hàn Lập mỉm cười.")

            state["finish"] = "length"
            with self.assertRaises(BackendError) as ctx:
                backend.translate(
                    system_prompt="sys", user_prompt="usr", model="local-model"
                )
            self.assertEqual(ctx.exception.code, "OPENAI_MAX_TOKENS")
        finally:
            srv.shutdown()
            srv.server_close()

    def test_antigravity_transcript_full_extraction_and_cleanup(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            brain_dir = Path(tmpdir) / "brain"
            conv_id = "conv-test-123"
            logs_dir = brain_dir / conv_id / ".system_generated" / "logs"
            logs_dir.mkdir(parents=True, exist_ok=True)

            # Write truncated compact transcript + full transcript with persona banner outside tags
            (logs_dir / "transcript.jsonl").write_text(
                json.dumps(
                    {
                        "step_index": 7,
                        "type": "PLANNER_RESPONSE",
                        "content": "Banner bị cắt...",
                        "truncated_fields": ["content"],
                    }
                )
                + "\n",
                encoding="utf-8",
            )
            (logs_dir / "transcript_full.jsonl").write_text(
                json.dumps(
                    {
                        "step_index": 7,
                        "type": "PLANNER_RESPONSE",
                        "content": (
                            "Kun : Banner mở đầu không mong muốn!\n"
                            "<TRANSLATION>\n"
                            "Hàn Lập đứng trước sơn môn Thất Huyền Môn.\n"
                            "</TRANSLATION>\n"
                            "Ghi chú thừa bên ngoài."
                        ),
                    }
                )
                + "\n",
                encoding="utf-8",
            )

            events: list[str] = []
            poll_count = {"n": 0}

            class AgyHandler(BaseHTTPRequestHandler):
                def log_message(self, format: str, *args: object) -> None:
                    return

                def do_POST(self) -> None:
                    length = int(self.headers.get("Content-Length", "0"))
                    _ = self.rfile.read(length)
                    method = self.path.rsplit("/", 1)[-1]
                    events.append(method)
                    assert self.headers.get("x-codeium-csrf-token") == "csrf-secret"

                    if method == "CreateConversation":
                        resp = {"conversationId": conv_id}
                    elif method == "GetConversation":
                        poll_count["n"] += 1
                        state = "RUN_STATE_RUNNING" if poll_count["n"] == 1 else "RUN_STATE_IDLE"
                        resp = {"state": {"runState": state}}
                    elif method == "DeleteConversation":
                        resp = {}
                    else:
                        resp = {}
                    body = json.dumps(resp).encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)

            srv, ls_url = self._start_server(AgyHandler)
            try:
                env_file = Path(tmpdir) / "antigravity_env.json"
                env_file.write_text(
                    json.dumps({"ls_address": ls_url, "csrf_token": "csrf-secret"}),
                    encoding="utf-8",
                )
                backend = AntigravityBackend(
                    {
                        "enabled": True,
                        "ls_address_env": "TEST_VBOOK_AGY_LS_ADDR",
                        "csrf_token_env": "TEST_VBOOK_AGY_CSRF_TOKEN",
                        "env_file": str(env_file),
                        "brain_dir": str(brain_dir),
                        "poll_interval_sec": 0.05,
                        "timeout_sec": 5,
                        "cleanup_mode": "delete",
                    },
                    base_dir=Path(tmpdir),
                )
                res = backend.translate(
                    system_prompt="sys", user_prompt="usr", model="flash"
                )
                self.assertEqual(res.text, "Hàn Lập đứng trước sơn môn Thất Huyền Môn.")
                self.assertEqual(events[0], "CreateConversation")
                self.assertIn("GetConversation", events)
                self.assertEqual(events[-1], "DeleteConversation")
            finally:
                srv.shutdown()
                srv.server_close()


if __name__ == "__main__":
    unittest.main()
