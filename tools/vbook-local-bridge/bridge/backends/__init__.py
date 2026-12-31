"""Backend adapter registry, base class and structured error types."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


class BackendError(Exception):
    """Structured error raised by translation backends."""

    def __init__(
        self,
        code: str,
        message: str,
        *,
        status_code: int = 502,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.retryable = retryable

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "message": self.message,
            "retryable": self.retryable,
        }


@dataclass
class BackendResult:
    text: str
    model: str
    finish_reason: str = "stop"


class BackendAdapter:
    name: str = "base"
    wrap_tags: bool = False

    def __init__(self, config: dict[str, Any] | None = None) -> None:
        self.config = config or {}

    def status(self) -> str:
        """Return one of: 'ready', 'disabled', 'unconfigured'."""
        if not self.config.get("enabled", True):
            return "disabled"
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
        raise NotImplementedError
