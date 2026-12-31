"""Antigravity local ConversationService adapter with transcript extraction."""

from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from . import BackendAdapter, BackendError, BackendResult


TRANSLATION_TAG_RE = re.compile(
    r"<TRANSLATION>\s*(.*?)\s*</TRANSLATION>",
    re.DOTALL | re.IGNORECASE,
)


def extract_tagged_translation(raw: str) -> str | None:
    matches = TRANSLATION_TAG_RE.findall(raw or "")
    if not matches:
        return None
    # Use the last match in case the prompt text was echoed earlier
    return matches[-1].strip()


def read_final_planner_response(brain_dir: Path, conv_id: str) -> str:
    """Read final PLANNER_RESPONSE.content from transcript.jsonl / transcript_full.jsonl."""
    logs_dir = brain_dir / conv_id / ".system_generated" / "logs"
    compact_path = logs_dir / "transcript.jsonl"
    full_path = logs_dir / "transcript_full.jsonl"

    if not compact_path.exists() and not full_path.exists():
        raise BackendError(
            "AGY_TRANSCRIPT_MISSING",
            f"Không tìm thấy transcript cho hội thoại {conv_id}.",
            status_code=502,
            retryable=False,
        )

    target_path = compact_path if compact_path.exists() else full_path
    last_entry: dict[str, Any] | None = None
    last_line_no = -1
    with target_path.open("r", encoding="utf-8", errors="replace") as fh:
        for line_no, line in enumerate(fh):
            line = line.strip()
            if not line:
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError:
                continue
            if not isinstance(entry, dict):
                continue
            etype = str(entry.get("type") or entry.get("role") or "").upper()
            if etype in ("PLANNER_RESPONSE", "ASSISTANT", "MODEL_RESPONSE") or (
                entry.get("planner_response") is not None
            ):
                last_entry = entry
                last_line_no = line_no

    if last_entry is None:
        raise BackendError(
            "AGY_NO_PLANNER_RESPONSE",
            f"Không tìm thấy PLANNER_RESPONSE trong transcript {conv_id}.",
            status_code=502,
            retryable=False,
        )

    if last_entry.get("truncated_fields") and target_path != full_path and full_path.exists():
        step_index = last_entry.get("step_index")
        matched_full: dict[str, Any] | None = None
        with full_path.open("r", encoding="utf-8", errors="replace") as fh:
            for line_no, line in enumerate(fh):
                line = line.strip()
                if not line:
                    continue
                try:
                    entry = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if step_index is not None and entry.get("step_index") == step_index:
                    matched_full = entry
                    break
                if line_no == last_line_no:
                    matched_full = entry
        if matched_full is not None:
            last_entry = matched_full

    content = last_entry.get("content")
    if content is None and isinstance(last_entry.get("planner_response"), dict):
        content = last_entry["planner_response"].get("content")
    if isinstance(content, list):
        content = "".join(
            str(item.get("text") or "") if isinstance(item, dict) else str(item)
            for item in content
        )
    return str(content or "")


class AntigravityBackend(BackendAdapter):
    name = "antigravity"
    wrap_tags = True

    def __init__(self, config: dict[str, Any] | None = None, base_dir: Path | None = None) -> None:
        super().__init__(config)
        self.base_dir = base_dir or Path.cwd()

    def _resolve_env(self) -> tuple[str, str]:
        addr_env = str(self.config.get("ls_address_env") or "ANTIGRAVITY_LS_ADDRESS")
        csrf_env = str(self.config.get("csrf_token_env") or "ANTIGRAVITY_CSRF_TOKEN")

        file_addr = ""
        file_csrf = ""
        env_file_raw = str(self.config.get("env_file") or "data/antigravity_env.json")
        env_path = Path(env_file_raw)
        if not env_path.is_absolute():
            env_path = (self.base_dir / env_path).resolve()

        if env_path.exists():
            try:
                data = json.loads(env_path.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    file_addr = str(
                        data.get("ls_address") or data.get(addr_env) or ""
                    ).strip()
                    file_csrf = str(
                        data.get("csrf_token") or data.get(csrf_env) or ""
                    ).strip()
            except (OSError, json.JSONDecodeError):
                pass

        # Prefer env_file when complete because SessionStart hook keeps it fresh
        # while a long-running Bridge daemon retains its startup os.environ.
        if file_addr and file_csrf:
            ls_address, csrf_token = file_addr, file_csrf
        else:
            ls_address = os.environ.get(addr_env, "").strip() or file_addr
            csrf_token = os.environ.get(csrf_env, "").strip() or file_csrf

        if ls_address and not ls_address.startswith(("http://", "https://")):
            ls_address = f"http://{ls_address}"
        return ls_address.rstrip("/"), csrf_token

    def _brain_dir(self) -> Path:
        raw = str(
            self.config.get("brain_dir")
            or "/data/user/0/com.agy/files/.gemini/antigravity-app/brain"
        )
        return Path(raw).expanduser()

    def status(self) -> str:
        if not self.config.get("enabled", False):
            return "disabled"
        addr, csrf = self._resolve_env()
        if not addr or not csrf:
            return "unconfigured"
        return "ready"

    def _rpc(
        self,
        ls_address: str,
        csrf_token: str,
        method: str,
        payload: dict[str, Any],
        timeout: float,
    ) -> dict[str, Any]:
        url = f"{ls_address}/product.v1.ConversationService/{method}"
        req = urllib.request.Request(
            url=url,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            method="POST",
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Connect-Protocol-Version": "1",
                "x-antigravity-csrf-token": csrf_token,
                "x-codeium-csrf-token": csrf_token,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            code = exc.code
            exc.close()
            if code in (401, 403):
                raise BackendError(
                    "AGY_AUTH_ERROR",
                    "Cần cập nhật session Antigravity (CSRF token không hợp lệ).",
                    status_code=502,
                    retryable=False,
                )
            raise BackendError(
                "AGY_HTTP_ERROR",
                f"Antigravity ConversationService/{method} trả HTTP {code}.",
                status_code=502,
                retryable=code >= 500,
            )
        except (TimeoutError, urllib.error.URLError) as exc:
            raise BackendError(
                "AGY_UNREACHABLE",
                f"Không kết nối được Antigravity LS (Cần cập nhật session Antigravity): {exc}",
                status_code=504,
                retryable=True,
            )
        if not raw.strip():
            return {}
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError as exc:
            raise BackendError(
                "AGY_BAD_JSON",
                f"Antigravity trả JSON không hợp lệ: {exc}",
                status_code=502,
                retryable=False,
            )

    def _cleanup(self, ls_address: str, csrf_token: str, conv_id: str) -> None:
        mode = str(self.config.get("cleanup_mode") or "delete").lower()
        if mode == "none":
            return
        try:
            if mode == "archive":
                self._rpc(
                    ls_address,
                    csrf_token,
                    "UpdateConversation",
                    {
                        "conversationId": conv_id,
                        "annotations": {"archived": True},
                    },
                    timeout=10.0,
                )
            else:
                self._rpc(
                    ls_address,
                    csrf_token,
                    "DeleteConversation",
                    {"conversationId": conv_id},
                    timeout=10.0,
                )
        except BackendError:
            pass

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
                "Backend antigravity đang bị tắt trong config.json.",
                status_code=503,
            )

        ls_address, csrf_token = self._resolve_env()
        if not ls_address or not csrf_token:
            raise BackendError(
                "AGY_NOT_CONFIGURED",
                "Cần cập nhật session Antigravity (thiếu ANTIGRAVITY_LS_ADDRESS hoặc CSRF token).",
                status_code=503,
            )

        total_timeout = float(timeout_sec or self.config.get("timeout_sec", 120))
        poll_interval = max(0.1, float(self.config.get("poll_interval_sec", 0.8)))
        deadline = time.monotonic() + total_timeout
        model_id = (model or "flash").strip()

        full_prompt = (
            f"{system_prompt}\n\n"
            f"---\n"
            f"NỘI DUNG CẦN XỬ LÝ:\n{user_prompt}\n\n"
            f"Nhắc lại: Chỉ trả kết quả bên trong cặp thẻ <TRANSLATION>...</TRANSLATION>."
        )

        create_payload = {
            "tags": ["vbook-bridge"],
            "model": model_id,
            "prompt": [{"text": full_prompt}],
        }
        try:
            created = self._rpc(
                ls_address,
                csrf_token,
                "CreateConversation",
                create_payload,
                timeout=min(20.0, total_timeout),
            )
        except BackendError as exc:
            if exc.code in ("AGY_AUTH_ERROR", "AGY_UNREACHABLE"):
                new_addr, new_csrf = self._resolve_env()
                if new_addr and new_csrf and (new_addr, new_csrf) != (ls_address, csrf_token):
                    ls_address, csrf_token = new_addr, new_csrf
                    created = self._rpc(
                        ls_address,
                        csrf_token,
                        "CreateConversation",
                        create_payload,
                        timeout=min(20.0, total_timeout),
                    )
                else:
                    raise
            else:
                raise
        conv_obj = created.get("conversation") if isinstance(created.get("conversation"), dict) else {}
        conv_id = str(
            created.get("conversationId")
            or created.get("id")
            or conv_obj.get("conversationId")
            or conv_obj.get("id")
            or ""
        ).strip()
        if not conv_id:
            raise BackendError(
                "AGY_NO_CONV_ID",
                "Antigravity CreateConversation không trả conversationId.",
                status_code=502,
            )

        try:
            while time.monotonic() < deadline:
                state_resp = self._rpc(
                    ls_address,
                    csrf_token,
                    "GetConversation",
                    {"conversationId": conv_id},
                    timeout=min(15.0, max(2.0, deadline - time.monotonic())),
                )
                conv_resp = state_resp.get("conversation") if isinstance(state_resp.get("conversation"), dict) else state_resp
                state = conv_resp.get("state") if isinstance(conv_resp.get("state"), dict) else conv_resp
                run_state = str(state.get("runState") or "").upper()
                if run_state == "RUN_STATE_IDLE":
                    break
                if run_state in ("RUN_STATE_ERROR", "RUN_STATE_FAILED", "RUN_STATE_CANCELLED"):
                    raise BackendError(
                        "AGY_RUN_FAILED",
                        f"Hội thoại Antigravity kết thúc với trạng thái {run_state}.",
                        status_code=502,
                        retryable=True,
                    )
                time.sleep(min(poll_interval, max(0.05, deadline - time.monotonic())))
            else:
                raise BackendError(
                    "BACKEND_TIMEOUT",
                    f"Backend antigravity quá thời gian phản hồi sau {int(total_timeout)} giây.",
                    status_code=504,
                    retryable=True,
                )

            raw_content = read_final_planner_response(self._brain_dir(), conv_id)
            extracted = extract_tagged_translation(raw_content)
            if extracted is None:
                raise BackendError(
                    "AGY_MISSING_TAGS",
                    "Antigravity output không chứa thẻ <TRANSLATION>...</TRANSLATION>.",
                    status_code=502,
                    retryable=True,
                )
            if not extracted:
                raise BackendError(
                    "AGY_EMPTY_TEXT",
                    "Nội dung bên trong <TRANSLATION> rỗng.",
                    status_code=502,
                    retryable=True,
                )
            return BackendResult(text=extracted, model=model_id, finish_reason="stop")
        finally:
            self._cleanup(ls_address, csrf_token, conv_id)
