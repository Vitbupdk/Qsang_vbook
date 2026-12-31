"""Configuration loader with env overrides and profile resolution."""

from __future__ import annotations

import copy
import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


DEFAULT_PROFILES: list[dict[str, Any]] = [
    {
        "id": "auto",
        "name": "Tự động (Mặc định Bridge)",
        "description": "Dùng default_profile cấu hình trong config.json",
        "backend": "$default",
        "model": "",
    },
    {
        "id": "antigravity-smart",
        "name": "Antigravity Thông Minh (Lite → Flash/Pro)",
        "description": "Mặc định Flash Lite siêu nhanh, tự nâng cấp Flash/Pro khi gặp thơ, cổ văn hoặc lỗi",
        "backend": "smart",
        "model": "smart-v1",
        "fast_profile": "antigravity-lite",
        "escalate_profile": "antigravity-flash",
        "high_profile": "antigravity-pro",
    },
    {
        "id": "antigravity-lite",
        "name": "Antigravity Siêu Nhanh (Flash Lite)",
        "description": "Tốc độ nhanh nhất cho đọc truyện liên tục qua Antigravity",
        "backend": "antigravity",
        "model": "flash_lite",
    },
    {
        "id": "gemini-fast",
        "name": "Gemini Nhanh",
        "description": "Nhanh, ổn định cho đọc truyện liên tục",
        "backend": "gemini",
        "model": "gemini-2.5-flash",
    },
    {
        "id": "gemini-quality",
        "name": "Gemini Chất Lượng Cao",
        "description": "Văn phong mượt hơn cho truyện khó",
        "backend": "gemini",
        "model": "gemini-2.5-pro",
    },
    {
        "id": "openai-default",
        "name": "OpenAI-Compatible (DeepSeek / Local)",
        "description": "Endpoint /chat/completions cấu hình trên Bridge",
        "backend": "openai_compat",
        "model": "deepseek-chat",
    },
    {
      "id": "antigravity-flash",
      "name": "Antigravity Bridge (Flash)",
      "description": "Dịch qua Antigravity ConversationService cục bộ",
      "backend": "antigravity",
      "model": "flash",
    },
    {
        "id": "antigravity-pro",
        "name": "Antigravity Bridge (Pro)",
        "description": "Dịch chất lượng cao qua Antigravity ConversationService",
        "backend": "antigravity",
        "model": "pro",
    },
    {
        "id": "mock",
        "name": "Mock Offline",
        "description": "Backend giả lập kiểm thử không tốn quota",
        "backend": "mock",
        "model": "mock-v1",
    },
]

DEFAULT_CONFIG: dict[str, Any] = {
    "server": {
        "host": "127.0.0.1",
        "port": 18765,
        "auth_token": "",
        "require_auth_for_health": False,
        "max_request_bytes": 1_048_576,
        "request_deadline_sec": 150,
    },
    "storage": {
        "db_path": "data/bridge.db",
        "max_cache_entries": 5000,
    },
    "translation": {
        "default_profile": "gemini-fast",
        "profiler_profile": "antigravity-pro",
        "rolling_glossary_profile": "antigravity-flash",
        "default_style": "huyen-huyen",
        "prompt_version": "v1",
        "max_chunk_weight": 7500,
        "max_toc_lines_per_chunk": 80,
        "max_toc_chars_per_chunk": 4000,
        "max_glossary_terms": 100,
        "repair_remaining_han": True,
        "local_hanviet_max_span": 4,
        "llm_repair_min_han_chars": 4,
        "smart_escalate_han_threshold": 12,
        "max_retries": 2,
        "parallel_chunks": 1,
    },
    "backends": {
        "gemini": {
            "enabled": True,
            "api_keys": [],
            "api_keys_env": "GEMINI_API_KEYS",
            "base_url": "https://generativelanguage.googleapis.com/v1beta",
            "timeout_sec": 60,
            "temperature": 0.25,
            "max_output_tokens": 16384,
            "disable_safety_filters": True,
            "thinking_budget": None,
            "key_cooldown_sec": 60,
        },
        "openai_compat": {
            "enabled": False,
            "base_url": "https://api.deepseek.com/v1",
            "api_key": "",
            "api_key_env": "OPENAI_API_KEY",
            "timeout_sec": 75,
            "temperature": 0.3,
            "max_tokens": 8192,
        },
        "antigravity": {
            "enabled": False,
            "ls_address_env": "ANTIGRAVITY_LS_ADDRESS",
            "csrf_token_env": "ANTIGRAVITY_CSRF_TOKEN",
            "env_file": "data/antigravity_env.json",
            "brain_dir": "/data/user/0/com.agy/files/.gemini/antigravity-app/brain",
            "poll_interval_sec": 0.8,
            "timeout_sec": 120,
            "cleanup_mode": "delete",
        },
        "mock": {
            "enabled": True,
        },
    },
    "profiles": DEFAULT_PROFILES,
}


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = copy.deepcopy(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = _deep_merge(out[key], value)
        else:
            out[key] = copy.deepcopy(value)
    return out


@dataclass
class ResolvedProfile:
    profile_id: str
    backend: str
    model: str
    fast_profile: str = ""
    escalate_profile: str = ""
    high_profile: str = ""


@dataclass
class BridgeConfig:
    raw: dict[str, Any] = field(default_factory=lambda: copy.deepcopy(DEFAULT_CONFIG))
    base_dir: Path = field(default_factory=Path.cwd)

    @property
    def server(self) -> dict[str, Any]:
        return self.raw["server"]

    @property
    def storage(self) -> dict[str, Any]:
        return self.raw["storage"]

    @property
    def translation(self) -> dict[str, Any]:
        return self.raw["translation"]

    @property
    def backends(self) -> dict[str, Any]:
        return self.raw["backends"]

    @property
    def profiles(self) -> list[dict[str, Any]]:
        return self.raw["profiles"]

    def resolve_path(self, raw_path: str) -> Path:
        p = Path(raw_path)
        if p.is_absolute():
            return p
        return (self.base_dir / p).resolve()

    @property
    def db_path(self) -> Path:
        return self.resolve_path(str(self.storage["db_path"]))

    def resolve_profile(self, requested_id: str | None) -> ResolvedProfile:
        req = (requested_id or "auto").strip() or "auto"
        profile_map = {str(p["id"]): p for p in self.profiles}

        if req == "auto":
            default_id = str(self.translation.get("default_profile") or "mock").strip()
            if default_id == "auto":
                default_id = "mock"
            target = profile_map.get(default_id)
            if not target:
                raise KeyError(f"Unknown default profile: {default_id}")
            req = default_id
        else:
            target = profile_map.get(req)
            if not target:
                raise KeyError(f"Unknown model profile: {req}")

        backend = str(target.get("backend") or "").strip()
        model = str(target.get("model") or "").strip()

        if backend == "$default":
            default_id = str(self.translation.get("default_profile") or "mock").strip()
            if default_id == req or default_id not in profile_map:
                raise KeyError(f"Invalid $default target profile: {default_id}")
            return self.resolve_profile(default_id)

        if not backend:
            raise KeyError(f"Profile {req} missing backend")

        return ResolvedProfile(
            profile_id=req,
            backend=backend,
            model=model,
            fast_profile=str(target.get("fast_profile") or "").strip(),
            escalate_profile=str(target.get("escalate_profile") or "").strip(),
            high_profile=str(target.get("high_profile") or "").strip(),
        )

    def public_models(self, backend_statuses: dict[str, str] | None = None) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        default_profile = str(self.translation.get("default_profile") or "mock")
        for p in self.profiles:
            pid = str(p.get("id") or "")
            backend = str(p.get("backend") or "")
            check_backend = backend
            if backend == "$default":
                resolved_backend = ""
                try:
                    resolved = self.resolve_profile(default_profile)
                    if resolved.backend == "smart" and resolved.fast_profile:
                        resolved_backend = self.resolve_profile(resolved.fast_profile).backend
                    else:
                        resolved_backend = resolved.backend
                except KeyError:
                    resolved_backend = ""
                is_net = resolved_backend != "mock"
                check_backend = resolved_backend
            elif backend == "smart":
                fast_id = str(p.get("fast_profile") or "").strip()
                resolved_backend = ""
                if fast_id:
                    try:
                        resolved_backend = self.resolve_profile(fast_id).backend
                    except KeyError:
                        resolved_backend = ""
                is_net = resolved_backend != "mock"
                check_backend = resolved_backend
            else:
                is_net = backend != "mock"

            desc = str(p.get("description") or "")
            if backend_statuses and check_backend in backend_statuses:
                status = backend_statuses[check_backend]
                if status != "ready":
                    desc = f"{desc} [{status}]".strip()

            out.append(
                {
                    "id": pid,
                    "name": str(p.get("name") or pid),
                    "description": desc,
                    "isNetworkRequired": is_net,
                }
            )
        return out


def load_config(
    config_path: str | Path | None = None,
    *,
    host: str | None = None,
    port: int | None = None,
    db_path: str | None = None,
    auth_token: str | None = None,
) -> BridgeConfig:
    raw = copy.deepcopy(DEFAULT_CONFIG)
    base_dir = Path.cwd()

    if config_path is not None:
        cp = Path(config_path).expanduser().resolve()
        if not cp.exists():
            raise FileNotFoundError(f"Config file not found: {cp}")
        with cp.open("r", encoding="utf-8") as fh:
            loaded = json.load(fh)
        if not isinstance(loaded, dict):
            raise ValueError("config.json must be a JSON object")
        raw = _deep_merge(raw, loaded)
        base_dir = cp.parent

    # Environment variable overrides
    if os.environ.get("VBOOK_BRIDGE_HOST"):
        raw["server"]["host"] = os.environ["VBOOK_BRIDGE_HOST"]
    if os.environ.get("VBOOK_BRIDGE_PORT"):
        raw["server"]["port"] = int(os.environ["VBOOK_BRIDGE_PORT"])
    if "VBOOK_BRIDGE_TOKEN" in os.environ:
        raw["server"]["auth_token"] = os.environ["VBOOK_BRIDGE_TOKEN"]
    if os.environ.get("VBOOK_BRIDGE_DB_PATH"):
        raw["storage"]["db_path"] = os.environ["VBOOK_BRIDGE_DB_PATH"]
    if os.environ.get("VBOOK_BRIDGE_DEFAULT_PROFILE"):
        raw["translation"]["default_profile"] = os.environ["VBOOK_BRIDGE_DEFAULT_PROFILE"]

    # CLI overrides
    if host is not None:
        raw["server"]["host"] = host
    if port is not None:
        raw["server"]["port"] = int(port)
    if db_path is not None:
        raw["storage"]["db_path"] = db_path
    if auth_token is not None:
        raw["server"]["auth_token"] = auth_token

    # Basic validation & normalization
    raw["server"]["port"] = int(raw["server"]["port"])
    raw["server"]["max_request_bytes"] = max(1024, int(raw["server"]["max_request_bytes"]))
    raw["server"]["request_deadline_sec"] = max(5, int(raw["server"]["request_deadline_sec"]))
    raw["storage"]["max_cache_entries"] = max(10, int(raw["storage"]["max_cache_entries"]))
    raw["translation"]["max_chunk_weight"] = max(500, int(raw["translation"]["max_chunk_weight"]))
    raw["translation"]["max_toc_lines_per_chunk"] = max(1, int(raw["translation"]["max_toc_lines_per_chunk"]))
    raw["translation"]["max_toc_chars_per_chunk"] = max(200, int(raw["translation"]["max_toc_chars_per_chunk"]))
    raw["translation"]["max_glossary_terms"] = max(0, int(raw["translation"]["max_glossary_terms"]))
    raw["translation"]["max_retries"] = max(0, min(5, int(raw["translation"]["max_retries"])))
    raw["translation"]["parallel_chunks"] = max(1, min(6, int(raw["translation"]["parallel_chunks"])))

    return BridgeConfig(raw=raw, base_dir=base_dir)
