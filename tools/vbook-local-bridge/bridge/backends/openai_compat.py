"""OpenAI-compatible /chat/completions backend adapter."""

from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from typing import Any

from . import BackendAdapter, BackendError, BackendResult


THINK_TAG_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


def strip_think_tags(text: str) -> str:
    cleaned = THINK_TAG_RE.sub("", text or "")
    return cleaned.strip()


class OpenAICompatBackend(BackendAdapter):
    name = "openai_compat"

    def _resolve_api_key(self) -> str:
        key = str(self.config.get("api_key") or "").strip()
        if key:
            return key
        env_name = str(self.config.get("api_key_env") or "OPENAI_API_KEY")
        return os.environ.get(env_name, "").strip()

    def _is_local_url(self, base_url: str) -> bool:
        low = base_url.lower()
        return (
            "127.0.0.1" in low
            or "localhost" in low
            or "://192.168." in low
            or "://10." in low
            or "://172." in low
        )

    def status(self) -> str:
        if not self.config.get("enabled", False):
            return "disabled"
        base_url = str(self.config.get("base_url") or "").strip()
        if not base_url:
            return "unconfigured"
        if not self._resolve_api_key() and not self._is_local_url(base_url):
            return "unconfigured"
        return "ready"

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
        if not self.config.get("enabled", False):
            raise BackendError(
                "BACKEND_DISABLED",
                "Backend openai_compat đang bị tắt trong config.json.",
                status_code=503,
            )

        base_url = str(self.config.get("base_url") or "").rstrip("/")
        if not base_url:
            raise BackendError(
                "OPENAI_NO_BASE_URL",
                "Chưa cấu hình base_url cho openai_compat.",
                status_code=503,
            )

        api_key = self._resolve_api_key()
        if not api_key and not self._is_local_url(base_url):
            raise BackendError(
                "OPENAI_NO_KEY",
                "Chưa cấu hình API key cho openai_compat (api_key hoặc OPENAI_API_KEY).",
                status_code=503,
            )

        model_id = (model or "deepseek-chat").strip()
        endpoint = f"{base_url}/chat/completions"
        req_timeout = float(timeout_sec or self.config.get("timeout_sec", 75))

        payload = {
            "model": model_id,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.0 if mode == "repair" else float(self.config.get("temperature", 0.3)),
            "max_tokens": int(self.config.get("max_tokens", 8192)),
            "stream": False,
        }
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"

        req = urllib.request.Request(
            url=endpoint,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            method="POST",
            headers=headers,
        )
        try:
            with urllib.request.urlopen(req, timeout=req_timeout) as resp:
                raw_body = resp.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            code = exc.code
            exc.close()
            if code == 429:
                raise BackendError(
                    "OPENAI_RATE_LIMIT",
                    "Endpoint OpenAI-compatible vượt giới hạn tốc độ (429).",
                    status_code=429,
                    retryable=True,
                )
            if code in (401, 403):
                raise BackendError(
                    "OPENAI_AUTH_ERROR",
                    f"API key OpenAI-compatible không hợp lệ ({code}).",
                    status_code=502,
                    retryable=False,
                )
            raise BackendError(
                "OPENAI_HTTP_ERROR",
                f"OpenAI-compatible trả HTTP {code}.",
                status_code=502,
                retryable=code >= 500,
            )
        except (TimeoutError, urllib.error.URLError) as exc:
            raise BackendError(
                "BACKEND_TIMEOUT",
                f"Backend openai_compat lỗi mạng hoặc quá thời gian sau {int(req_timeout)} giây: {exc}",
                status_code=504,
                retryable=True,
            )

        try:
            data = json.loads(raw_body)
        except json.JSONDecodeError as exc:
            raise BackendError(
                "OPENAI_BAD_JSON",
                f"OpenAI-compatible trả JSON không hợp lệ: {exc}",
                status_code=502,
                retryable=True,
            )

        choices = data.get("choices") or []
        if not choices:
            raise BackendError(
                "OPENAI_EMPTY_RESPONSE",
                "OpenAI-compatible không trả choices.",
                status_code=502,
                retryable=False,
            )

        choice = choices[0]
        finish_reason = str(choice.get("finish_reason") or "stop").lower()
        if finish_reason == "length":
            raise BackendError(
                "OPENAI_MAX_TOKENS",
                "OpenAI-compatible bị cắt cụt đầu ra (finish_reason=length).",
                status_code=502,
                retryable=False,
            )

        msg = choice.get("message") or {}
        content = msg.get("content")
        if isinstance(content, list):
            content = "".join(
                str(part.get("text") or "") for part in content if isinstance(part, dict)
            )
        cleaned = strip_think_tags(str(content or ""))
        if not cleaned:
            raise BackendError(
                "OPENAI_EMPTY_TEXT",
                "OpenAI-compatible trả nội dung rỗng.",
                status_code=502,
                retryable=True,
            )
        return BackendResult(text=cleaned, model=model_id, finish_reason=finish_reason)
