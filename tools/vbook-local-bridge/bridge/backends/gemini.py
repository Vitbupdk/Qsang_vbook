"""Google Gemini REST API backend adapter with key rotation and cooldown."""

from __future__ import annotations

import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from . import BackendAdapter, BackendError, BackendResult


SAFETY_CATEGORIES = [
    "HARM_CATEGORY_HARASSMENT",
    "HARM_CATEGORY_HATE_SPEECH",
    "HARM_CATEGORY_SEXUALLY_EXPLICIT",
    "HARM_CATEGORY_DANGEROUS_CONTENT",
]


class GeminiBackend(BackendAdapter):
    name = "gemini"

    def __init__(self, config: dict[str, Any] | None = None) -> None:
        super().__init__(config)
        self._lock = threading.Lock()
        self._key_index = 0
        self._cooldowns: dict[str, float] = {}

    def _collect_keys(self) -> list[str]:
        keys: list[str] = []
        raw_list = self.config.get("api_keys") or []
        if isinstance(raw_list, list):
            for k in raw_list:
                ks = str(k).strip()
                if ks and ks not in keys:
                    keys.append(ks)
        env_name = str(self.config.get("api_keys_env") or "GEMINI_API_KEYS")
        env_val = os.environ.get(env_name, "")
        if env_val:
            for part in env_val.split(","):
                ks = part.strip()
                if ks and ks not in keys:
                    keys.append(ks)
        return keys

    def status(self) -> str:
        if not self.config.get("enabled", True):
            return "disabled"
        if not self._collect_keys():
            return "unconfigured"
        return "ready"

    def _ordered_keys(self, keys: list[str]) -> list[str]:
        now = time.monotonic()
        with self._lock:
            n = len(keys)
            start = self._key_index % n
            rotated = [keys[(start + i) % n] for i in range(n)]
            available = [k for k in rotated if self._cooldowns.get(k, 0.0) <= now]
            cooling = [k for k in rotated if self._cooldowns.get(k, 0.0) > now]
            self._key_index = (start + 1) % n
            return available if available else cooling

    def _mark_cooldown(self, key: str, sec: float) -> None:
        with self._lock:
            self._cooldowns[key] = time.monotonic() + sec

    def _build_payload(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        mode: str,
    ) -> dict[str, Any]:
        gen_cfg: dict[str, Any] = {
            "temperature": 0.0 if mode == "repair" else float(self.config.get("temperature", 0.25)),
            "maxOutputTokens": int(self.config.get("max_output_tokens", 16384)),
        }
        thinking_budget = self.config.get("thinking_budget")
        if thinking_budget is not None:
            gen_cfg["thinkingConfig"] = {"thinkingBudget": int(thinking_budget)}

        payload: dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": gen_cfg,
        }
        if self.config.get("disable_safety_filters", True):
            payload["safetySettings"] = [
                {"category": cat, "threshold": "BLOCK_NONE"} for cat in SAFETY_CATEGORIES
            ]
        return payload

    def translate(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        timeout_sec: float | None = None,
        glossary: list[dict[str, Any]] | None = None,
        mode: str = "translate",
    ) -> BackendResult:
        if not self.config.get("enabled", True):
            raise BackendError("BACKEND_DISABLED", "Backend gemini đang bị tắt.", status_code=503)

        keys = self._collect_keys()
        if not keys:
            raise BackendError(
                "GEMINI_NO_KEY",
                "Chưa cấu hình API key cho Gemini (api_keys hoặc GEMINI_API_KEYS).",
                status_code=503,
            )

        base_url = str(
            self.config.get("base_url") or "https://generativelanguage.googleapis.com/v1beta"
        ).rstrip("/")
        model_id = (model or "gemini-2.5-flash").strip()
        endpoint = f"{base_url}/models/{urllib.parse.quote(model_id, safe='-._')}:generateContent"
        req_timeout = float(timeout_sec or self.config.get("timeout_sec", 60))
        cooldown_sec = float(self.config.get("key_cooldown_sec", 60))
        payload_bytes = json.dumps(
            self._build_payload(
                system_prompt=system_prompt, user_prompt=user_prompt, mode=mode
            ),
            ensure_ascii=False,
        ).encode("utf-8")

        last_err: BackendError | None = None
        for key in self._ordered_keys(keys):
            req = urllib.request.Request(
                url=f"{endpoint}?key={urllib.parse.quote(key, safe='')}",
                data=payload_bytes,
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=req_timeout) as resp:
                    raw_body = resp.read().decode("utf-8", errors="replace")
            except urllib.error.HTTPError as exc:
                err_body = ""
                try:
                    err_body = exc.read().decode("utf-8", errors="replace")
                except OSError:
                    pass
                code = exc.code
                exc.close()
                if code == 429:
                    self._mark_cooldown(key, cooldown_sec)
                    last_err = BackendError(
                        "GEMINI_RATE_LIMIT",
                        "Gemini API vượt giới hạn tốc độ (429).",
                        status_code=429,
                        retryable=True,
                    )
                    continue
                if code in (401, 403) or (code == 400 and "API key" in err_body):
                    self._mark_cooldown(key, cooldown_sec * 5)
                    last_err = BackendError(
                        "GEMINI_AUTH_ERROR",
                        f"Gemini API key không hợp lệ hoặc bị từ chối ({code}).",
                        status_code=502,
                        retryable=False,
                    )
                    continue
                raise BackendError(
                    "GEMINI_HTTP_ERROR",
                    f"Gemini trả HTTP {code}.",
                    status_code=502,
                    retryable=code >= 500,
                )
            except (TimeoutError, urllib.error.URLError) as exc:
                raise BackendError(
                    "BACKEND_TIMEOUT",
                    f"Backend gemini lỗi mạng hoặc quá thời gian sau {int(req_timeout)} giây: {exc}",
                    status_code=504,
                    retryable=True,
                )

            try:
                data = json.loads(raw_body)
            except json.JSONDecodeError as exc:
                raise BackendError(
                    "GEMINI_BAD_JSON",
                    f"Gemini trả JSON không hợp lệ: {exc}",
                    status_code=502,
                    retryable=True,
                )

            candidates = data.get("candidates") or []
            if not candidates:
                block_reason = ""
                fb = data.get("promptFeedback") or {}
                if isinstance(fb, dict):
                    block_reason = str(fb.get("blockReason") or "")
                raise BackendError(
                    "GEMINI_EMPTY_RESPONSE",
                    f"Gemini không trả nội dung ({block_reason or 'no candidates'}).",
                    status_code=502,
                    retryable=False,
                )

            cand = candidates[0]
            finish_reason = str(cand.get("finishReason") or "STOP").upper()
            if finish_reason == "MAX_TOKENS":
                raise BackendError(
                    "GEMINI_MAX_TOKENS",
                    "Gemini bị cắt cụt đầu ra (finishReason=MAX_TOKENS).",
                    status_code=502,
                    retryable=False,
                )
            if finish_reason in ("SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT"):
                raise BackendError(
                    "GEMINI_BLOCKED",
                    f"Gemini chặn đầu ra (finishReason={finish_reason}).",
                    status_code=502,
                    retryable=False,
                )

            parts = ((cand.get("content") or {}).get("parts")) or []
            text_chunks = [
                str(p.get("text"))
                for p in parts
                if isinstance(p, dict) and isinstance(p.get("text"), str) and not p.get("thought")
            ]
            out_text = "".join(text_chunks).strip()
            if not out_text:
                raise BackendError(
                    "GEMINI_EMPTY_TEXT",
                    "Gemini trả về văn bản rỗng.",
                    status_code=502,
                    retryable=True,
                )
            return BackendResult(text=out_text, model=model_id, finish_reason=finish_reason)

        if last_err is not None:
            raise last_err
        raise BackendError("GEMINI_EXHAUSTED", "Không còn Gemini API key khả dụng.", status_code=503)
