"""ThreadingHTTPServer with auth middleware and JSON REST endpoints."""

from __future__ import annotations

import hmac
import json
import logging
import re
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from . import __version__
from .backends import BackendError
from .config import BridgeConfig
from .glossary import parse_name_txt
from .orchestrator import TranslationOrchestrator
from .prompts import public_styles
from .storage import BridgeStorage


logger = logging.getLogger("vbook_bridge")
GLOSSARY_PATH_RE = re.compile(r"^/glossary/([^/]+)$")
BOOK_PROFILE_PATH_RE = re.compile(r"^/books/([^/]+)/profile$")
BOOK_ANALYZE_PATH_RE = re.compile(r"^/books/([^/]+)/analyze$")


class BridgeHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        config: BridgeConfig,
        storage: BridgeStorage,
        orchestrator: TranslationOrchestrator,
    ) -> None:
        self.config = config
        self.storage = storage
        self.orchestrator = orchestrator
        self.started_at = time.monotonic()
        super().__init__(server_address, BridgeRequestHandler)

    def server_close(self) -> None:
        try:
            self.orchestrator.close()
        finally:
            super().server_close()


class BridgeRequestHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server: BridgeHTTPServer

    def log_message(self, format: str, *args: Any) -> None:
        logger.info("%s - %s", self.address_string(), format % args)

    def _send_json(self, status_code: int, body: dict[str, Any]) -> None:
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
        try:
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            logger.debug("Client closed connection before response completed")

    def _send_error(
        self,
        status_code: int,
        code: str,
        message: str,
        *,
        retryable: bool = False,
    ) -> None:
        self._send_json(
            status_code,
            {
                "ok": False,
                "error": {
                    "code": code,
                    "message": message,
                    "retryable": retryable,
                },
            },
        )

    def _check_auth(self, path: str) -> bool:
        expected = str(self.server.config.server.get("auth_token") or "")
        if not expected:
            return True
        if path == "/health" and not self.server.config.server.get("require_auth_for_health", False):
            return True
        provided = str(self.headers.get("X-Bridge-Token") or "")
        if not provided or not hmac.compare_digest(provided, expected):
            self._send_error(
                401,
                "UNAUTHORIZED",
                "Thiếu hoặc sai header X-Bridge-Token.",
                retryable=False,
            )
            return False
        return True

    def _read_json_body(self) -> dict[str, Any] | None:
        max_bytes = int(self.server.config.server.get("max_request_bytes", 1_048_576))
        cl_raw = self.headers.get("Content-Length")
        if cl_raw is None:
            self._send_error(400, "MISSING_CONTENT_LENGTH", "Thiếu Content-Length.")
            return None
        try:
            length = int(cl_raw)
        except ValueError:
            self._send_error(400, "INVALID_CONTENT_LENGTH", "Content-Length không hợp lệ.")
            return None
        if length < 0:
            self._send_error(400, "INVALID_CONTENT_LENGTH", "Content-Length âm.")
            return None
        if length > max_bytes:
            self._send_error(
                413,
                "PAYLOAD_TOO_LARGE",
                f"Kích thước request vượt giới hạn {max_bytes} bytes.",
            )
            return None
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            self._send_error(400, "INVALID_JSON", f"JSON không hợp lệ: {exc}")
            return None
        if not isinstance(data, dict):
            self._send_error(400, "INVALID_PAYLOAD", "Body JSON phải là object.")
            return None
        return data

    def _parse_url(self) -> tuple[str, dict[str, list[str]]]:
        parsed = urllib.parse.urlsplit(self.path)
        return parsed.path, urllib.parse.parse_qs(parsed.query)

    # ── HTTP Methods ───────────────────────────────────────────────────

    def do_GET(self) -> None:
        path, qs = self._parse_url()
        if not self._check_auth(path):
            return
        try:
            if path == "/health":
                uptime = int(time.monotonic() - self.server.started_at)
                stats = self.server.storage.summary_counts()
                stats["prefetch_pending"] = self.server.orchestrator.prefetch_pending_count()
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "version": __version__,
                        "uptime_sec": uptime,
                        "default_profile": self.server.config.translation.get("default_profile"),
                        "journal_mode": self.server.storage.get_journal_mode(),
                        "backends": self.server.orchestrator.backend_statuses(),
                        "stats": stats,
                    },
                )
                return

            if path == "/models":
                statuses = self.server.orchestrator.backend_statuses()
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "models": self.server.config.public_models(statuses),
                    },
                )
                return

            if path == "/styles":
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "styles": public_styles(),
                    },
                )
                return

            if path == "/cache/stats":
                book_id = qs.get("book_id", [None])[0]
                stats = self.server.storage.cache_stats(book_id=book_id)
                self._send_json(200, {"ok": True, **stats})
                return

            m = GLOSSARY_PATH_RE.match(path)
            if m:
                book_id = urllib.parse.unquote(m.group(1))
                query = qs.get("q", [None])[0]
                limit_raw = qs.get("limit", ["500"])[0]
                try:
                    limit = int(limit_raw)
                except ValueError:
                    limit = 500
                items = self.server.storage.list_glossary(book_id, query=query, limit=limit)
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "book_id": book_id,
                        "items": items,
                    },
                )
                return

            m_prof = BOOK_PROFILE_PATH_RE.match(path)
            if m_prof:
                book_id = urllib.parse.unquote(m_prof.group(1))
                profile = self.server.storage.get_book_profile(book_id)
                glossary_count = len(self.server.storage.list_glossary(book_id, limit=5000))
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "book_id": book_id,
                        "profile": profile,
                        "glossary_count": glossary_count,
                    },
                )
                return

            self._send_error(404, "NOT_FOUND", f"Không tìm thấy endpoint GET {path}.")
        except Exception as exc:
            logger.exception("Unhandled error in GET %s", path)
            self._send_error(500, "INTERNAL_ERROR", str(exc))

    def do_POST(self) -> None:
        path, _ = self._parse_url()
        if not self._check_auth(path):
            return

        m_analyze = BOOK_ANALYZE_PATH_RE.match(path)
        if m_analyze:
            payload = self._read_json_body()
            if payload is None:
                return
            book_id = urllib.parse.unquote(m_analyze.group(1))
            try:
                result = self.server.orchestrator.analyze_book({**payload, "book_id": book_id})
                self._send_json(200, result)
            except BackendError as exc:
                self._send_error(
                    exc.status_code,
                    exc.code,
                    exc.message,
                    retryable=exc.retryable,
                )
            except Exception as exc:
                logger.exception("Unhandled error in POST %s", path)
                self._send_error(500, "INTERNAL_ERROR", str(exc))
            return

        if path == "/prefetch":
            payload = self._read_json_body()
            if payload is None:
                return
            raw_items = payload.get("items")
            if raw_items is None:
                raw_items = payload.get("prefetch_items")
            if not isinstance(raw_items, list):
                self._send_error(400, "INVALID_PAYLOAD", "Trường 'items' phải là mảng.")
                return
            try:
                summary = self.server.orchestrator.schedule_prefetch(payload, raw_items)
                self._send_json(202, {"ok": True, **summary})
            except BackendError as exc:
                self._send_error(
                    exc.status_code,
                    exc.code,
                    exc.message,
                    retryable=exc.retryable,
                )
            except Exception as exc:
                logger.exception("Unhandled error in POST /prefetch")
                self._send_error(500, "INTERNAL_ERROR", str(exc))
            return

        if path != "/translate":
            self._send_error(404, "NOT_FOUND", f"Không tìm thấy endpoint POST {path}.")
            return
        payload = self._read_json_body()
        if payload is None:
            return
        try:
            result = self.server.orchestrator.translate(payload)
            self._send_json(200, result)
            prefetch_items = payload.get("prefetch_items")
            if isinstance(prefetch_items, list) and prefetch_items:
                try:
                    self.server.orchestrator.schedule_prefetch(payload, prefetch_items)
                except Exception:
                    logger.exception("Failed to schedule background prefetch")
        except BackendError as exc:
            self._send_error(
                exc.status_code,
                exc.code,
                exc.message,
                retryable=exc.retryable,
            )
        except Exception as exc:
            logger.exception("Unhandled error in POST /translate")
            self._send_error(500, "INTERNAL_ERROR", str(exc))

    def do_PUT(self) -> None:
        path, _ = self._parse_url()
        if not self._check_auth(path):
            return

        m_prof = BOOK_PROFILE_PATH_RE.match(path)
        if m_prof:
            payload = self._read_json_body()
            if payload is None:
                return
            try:
                book_id = urllib.parse.unquote(m_prof.group(1))
                existing = self.server.storage.get_book_profile(book_id) or {}
                profile = self.server.storage.upsert_book_profile(
                    book_id,
                    title=str(payload.get("title") if "title" in payload else existing.get("title", "")),
                    author=str(payload.get("author") if "author" in payload else existing.get("author", "")),
                    suggested_style=str(
                        payload.get("suggested_style")
                        if "suggested_style" in payload
                        else existing.get("suggested_style", "")
                    ),
                    book_prompt=str(
                        payload.get("book_prompt")
                        if "book_prompt" in payload
                        else existing.get("book_prompt", "")
                    ),
                    summary=str(
                        payload.get("summary") if "summary" in payload else existing.get("summary", "")
                    ),
                    source_chapters=int(
                        payload.get("source_chapters")
                        if "source_chapters" in payload
                        else existing.get("source_chapters", 0)
                    ),
                    model_used=str(
                        payload.get("model_used")
                        if "model_used" in payload
                        else existing.get("model_used", "manual")
                    ),
                )
                self._send_json(200, {"ok": True, "book_id": book_id, "profile": profile})
            except Exception as exc:
                logger.exception("Unhandled error in PUT %s", path)
                self._send_error(500, "INTERNAL_ERROR", str(exc))
            return

        m = GLOSSARY_PATH_RE.match(path)
        if not m:
            self._send_error(404, "NOT_FOUND", f"Không tìm thấy endpoint PUT {path}.")
            return
        payload = self._read_json_body()
        if payload is None:
            return
        try:
            book_id = urllib.parse.unquote(m.group(1))
            mode = str(payload.get("mode") or "merge").lower()
            if mode not in ("merge", "replace"):
                mode = "merge"
            items: list[dict[str, Any]] = []
            if isinstance(payload.get("items"), list):
                items.extend(payload["items"])
            if isinstance(payload.get("text"), str) and payload["text"].strip():
                kind = str(payload.get("kind") or "term")
                items.extend(parse_name_txt(payload["text"], kind=kind))
            upserted, total = self.server.storage.upsert_glossary(book_id, items, mode=mode)
            self._send_json(
                200,
                {
                    "ok": True,
                    "book_id": book_id,
                    "upserted": upserted,
                    "total": total,
                },
            )
        except Exception as exc:
            logger.exception("Unhandled error in PUT %s", path)
            self._send_error(500, "INTERNAL_ERROR", str(exc))

    def do_DELETE(self) -> None:
        path, qs = self._parse_url()
        if not self._check_auth(path):
            return
        try:
            if path == "/cache":
                delete_all = str(qs.get("all", ["false"])[0]).lower() in ("1", "true", "yes")
                book_id = qs.get("book_id", [None])[0]
                cache_key = qs.get("cache_key", [None])[0]
                if not delete_all and book_id is None and not cache_key:
                    self._send_error(
                        400,
                        "MISSING_FILTER",
                        "Cần truyền query book_id, cache_key hoặc all=true.",
                    )
                    return
                deleted = self.server.storage.delete_cache(
                    book_id=book_id, cache_key=cache_key, delete_all=delete_all
                )
                self._send_json(200, {"ok": True, "deleted": deleted})
                return

            m = GLOSSARY_PATH_RE.match(path)
            if m:
                book_id = urllib.parse.unquote(m.group(1))
                src = qs.get("src", [None])[0]
                deleted = self.server.storage.delete_glossary(book_id, src=src)
                self._send_json(200, {"ok": True, "deleted": deleted})
                return

            m_prof = BOOK_PROFILE_PATH_RE.match(path)
            if m_prof:
                book_id = urllib.parse.unquote(m_prof.group(1))
                with_glossary = str(qs.get("with_glossary", ["false"])[0]).lower() in (
                    "1",
                    "true",
                    "yes",
                )
                deleted_profile = self.server.storage.delete_book_profile(book_id)
                deleted_glossary = (
                    self.server.storage.delete_glossary(book_id) if with_glossary else 0
                )
                self._send_json(
                    200,
                    {
                        "ok": True,
                        "deleted_profile": deleted_profile,
                        "deleted_glossary": deleted_glossary,
                    },
                )
                return

            self._send_error(404, "NOT_FOUND", f"Không tìm thấy endpoint DELETE {path}.")
        except Exception as exc:
            logger.exception("Unhandled error in DELETE %s", path)
            self._send_error(500, "INTERNAL_ERROR", str(exc))


def create_server(
    config: BridgeConfig,
    *,
    host: str | None = None,
    port: int | None = None,
    backends: dict[str, Any] | None = None,
) -> BridgeHTTPServer:
    bind_host = host if host is not None else str(config.server["host"])
    bind_port = int(port if port is not None else config.server["port"])
    storage = BridgeStorage(
        config.db_path,
        max_cache_entries=int(config.storage.get("max_cache_entries", 5000)),
    )
    orchestrator = TranslationOrchestrator(config, storage, backends=backends)
    return BridgeHTTPServer((bind_host, bind_port), config, storage, orchestrator)
