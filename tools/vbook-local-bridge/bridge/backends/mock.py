"""Offline deterministic mock backend for testing and verification."""

from __future__ import annotations

import json
import re
import threading
from typing import Any

from . import BackendAdapter, BackendError, BackendResult
from ..validator import count_han


# Small built-in glossary/phrase map for readable deterministic Vietnamese mock output
MOCK_WORD_MAP = [
    ("第一章", "Chương 1"),
    ("第二章", "Chương 2"),
    ("第三章", "Chương 3"),
    ("初入", "Sơ nhập"),
    ("抬头望向", "ngẩng đầu nhìn về phía"),
    ("山门", "sơn môn"),
    ("说道", "nói"),
    ("问道", "hỏi"),
    ("点了点头", "gật đầu"),
    ("冷笑一声", "cười lạnh một tiếng"),
    ("心中一惊", "trong lòng giật mình"),
    ("灵气", "linh khí"),
    ("功法", "công pháp"),
    ("弟子", "đệ tử"),
    ("师兄", "sư huynh"),
    ("师妹", "sư muội"),
    ("长老", "trưởng lão"),
    ("掌门", "chưởng môn"),
    ("宗门", "tông môn"),
    ("修士", "tu sĩ"),
    ("修炼", "tu luyện"),
    ("境界", "cảnh giới"),
    ("丹药", "đan dược"),
    ("法宝", "pháp bảo"),
    ("飞剑", "phi kiếm"),
    ("神识", "thần thức"),
    ("微笑", "mỉm cười"),
    ("沉默", "im lặng"),
    ("转身", "xoay người"),
    ("离开", "rời đi"),
]


class MockBackend(BackendAdapter):
    """Deterministic offline backend supporting test hooks for retry/repair/coalescing."""

    name = "mock"

    def __init__(self, config: dict[str, Any] | None = None) -> None:
        super().__init__(config)
        self._lock = threading.Lock()
        self.call_count = 0
        self.repair_call_count = 0
        self.last_system_prompt = ""
        self.last_user_prompt = ""
        # Test hook controls
        self.mode_hook: str = str(self.config.get("mode", "echo_translated"))
        self.inject_han_once: str = str(self.config.get("inject_han_once", ""))
        self.inject_error_once: BackendError | None = None
        self.delay_sec: float = float(self.config.get("delay_sec", 0.0))
        self.called_models: list[str] = []
        self.fail_once_for_models: dict[str, BackendError] = {}
        self.output_override_by_model: dict[str, str] = {}

    def reset_stats(self) -> None:
        with self._lock:
            self.call_count = 0
            self.repair_call_count = 0
            self.last_system_prompt = ""
            self.last_user_prompt = ""

    def status(self) -> str:
        if not self.config.get("enabled", True):
            return "disabled"
        return "ready"

    def _replace_terms(self, text: str, glossary: list[dict[str, Any]] | None) -> str:
        pairs: dict[str, str] = {}
        for src, dst in MOCK_WORD_MAP:
            pairs[src] = dst
        if glossary:
            for item in glossary:
                src = str(item.get("src") or "").strip()
                dst = str(item.get("dst") or "").strip()
                if src and dst:
                    pairs[src] = dst
        out = text
        for src, dst in sorted(pairs.items(), key=lambda kv: -len(kv[0])):
            if src in out:
                out = out.replace(src, f" {dst} ")
        # Replace remaining Han characters with readable mock syllables so default output is clean
        out = re.sub(r"[\u3400-\u9fff\uf900-\ufaff]+", lambda m: " từ" * len(m.group(0)), out)
        # Convert common CJK punctuation
        out = (
            out.replace("。", ".")
            .replace("，", ", ")
            .replace("！", "!")
            .replace("？", "?")
            .replace("：", ": ")
            .replace("；", "; ")
            .replace("“", '"')
            .replace("”", '"')
            .replace("‘", "'")
            .replace("’", "'")
            .replace("……", "...")
            .replace("、", ", ")
        )
        # Tidy spaces per line while preserving exact newlines
        cleaned_lines: list[str] = []
        for line in out.split("\n"):
            line = re.sub(r"[ \t]{2,}", " ", line)
            line = re.sub(r" +([,.!?;:])", r"\1", line)
            cleaned_lines.append(line.strip() if line.strip() else "")
        return "\n".join(cleaned_lines)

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
        if self.delay_sec > 0:
            import time

            time.sleep(self.delay_sec)

        with self._lock:
            self.last_system_prompt = system_prompt
            self.last_user_prompt = user_prompt
            self.called_models.append(model or "mock-v1")
            if model in self.fail_once_for_models:
                err = self.fail_once_for_models.pop(model)
                raise err
            if self.inject_error_once is not None:
                err = self.inject_error_once
                self.inject_error_once = None
                raise err
            if mode == "repair":
                self.repair_call_count += 1
            else:
                self.call_count += 1
                current_call = self.call_count

        if mode == "rolling_glossary":
            rolling_entities = [
                ("天南大陆", "Thiên Nam Đại Lục", "place", "Đại lục mới"),
                ("黄枫谷", "Hoàng Phong Cốc", "sect", "Tông môn tu tiên"),
                ("结丹期", "Kết Đan kỳ", "realm", "Cảnh giới tu tiên bậc ba"),
                ("韩立", "Hàn Lập", "person", "Nhân vật chính"),
                ("七玄门", "Thất Huyền Môn", "sect", "Môn phái mở đầu"),
                ("青竹蜂云剑", "Thanh Trúc Phong Vân Kiếm", "item", "Pháp bảo kiếm"),
            ]
            # Exclude entries listed in existing glossary section
            ex_section = ""
            if "TỪ ĐIỂN ĐÃ CÓ" in user_prompt and "CHƯƠNG MỚI CẦN QUÉT" in user_prompt:
                parts = user_prompt.split("CHƯƠNG MỚI CẦN QUÉT", 1)
                ex_section = parts[0]
                scan_section = parts[1]
            else:
                scan_section = user_prompt
            extracted = [
                {"src": src, "dst": dst, "kind": kind, "note": note}
                for src, dst, kind, note in rolling_entities
                if src in scan_section and src not in ex_section
            ]
            return BackendResult(
                text=json.dumps({"glossary": extracted}, ensure_ascii=False),
                model=model or "mock-v1",
            )

        if mode == "analyze":
            known_entities = [
                ("韩立", "Hàn Lập", "person", "Nhân vật chính, tính tình cẩn trọng"),
                ("七玄门", "Thất Huyền Môn", "sect", "Môn phái võ lâm nơi mở đầu"),
                ("墨大夫", "Mặc Đại Phu", "person", "Sư phụ thần bí của Hàn Lập"),
                ("筑基期", "Trúc Cơ kỳ", "realm", "Cảnh giới thứ hai trong tu tiên"),
                ("炼气期", "Luyện Khí kỳ", "realm", "Cảnh giới nhập môn tu tiên"),
                ("萧炎", "Tiêu Viêm", "person", "Nhân vật chính"),
                ("萧风", "Tiêu Phong", "person", "Nhân vật trong truyện"),
                ("方家", "Phương gia", "sect", "Gia tộc đối địch"),
            ]
            extracted = [
                {"src": src, "dst": dst, "kind": kind, "note": note}
                for src, dst, kind, note in known_entities
                if src in user_prompt
            ]
            if not extracted:
                han_tokens = re.findall(r"[\u3400-\u9fff\uf900-\ufaff]{2,4}", user_prompt)
                if han_tokens:
                    tok = han_tokens[0]
                    extracted.append(
                        {"src": tok, "dst": f"Thuật-ngữ-{tok}", "kind": "term", "note": "Mock trích xuất"}
                    )
            analysis = {
                "suggested_style": "huyen-huyen",
                "summary": "Hồ sơ mock phân tích tự động từ các chương mẫu tiếng Trung.",
                "book_prompt": (
                    "Giữ giọng văn huyền huyễn / tiên hiệp mạch lạc, Hán Việt tự nhiên. "
                    "Xưng hô cổ trang thống nhất (ta/ngươi, sư phụ/đệ tử, tiền bối/vãn bối). "
                    "Tuân thủ chặt chẽ bảng tên nhân vật và cảnh giới đã lập."
                ),
                "glossary": extracted,
            }
            return BackendResult(
                text=json.dumps(analysis, ensure_ascii=False),
                model=model or "mock-v1",
            )

        if mode == "repair":
            srcs = re.findall(r'src="([^"]+)"', user_prompt)
            repairs = []
            for src in srcs:
                dst = self._replace_terms(src, glossary).strip()
                if not dst or count_han(dst) > 0:
                    dst = "bản-vá"
                repairs.append({"src": src, "dst": dst})
            return BackendResult(
                text=json.dumps({"repairs": repairs}, ensure_ascii=False),
                model=model or "mock-v1",
            )

        if self.mode_hook == "inject_error":
            raise BackendError("MOCK_ERROR", "Mock backend configured to fail", retryable=False)

        if model in self.output_override_by_model:
            return BackendResult(text=self.output_override_by_model[model], model=model)

        translated = self._replace_terms(user_prompt, glossary)

        # Keep numbered lines intact for TOC; prefix only non-empty prose if configured
        is_toc = "CHẾ ĐỘ MỤC LỤC" in system_prompt
        if not is_toc and self.inject_han_once and current_call == 1:
            # Inject configured leftover Han marker for repair tests
            translated = translated + " " + self.inject_han_once

        if is_toc:
            out_lines = []
            for line in translated.split("\n"):
                m = re.match(r"^\[(\d+)\]\s*(.*)$", line)
                if m:
                    out_lines.append(f"[{m.group(1)}] {m.group(2).strip()}")
                elif line.strip():
                    out_lines.append(line.strip())
            translated = "\n".join(out_lines)
        elif translated.strip() and not self.config.get("omit_prefix", False):
            # Prefix first non-empty line with [MOCK-VI] so callers can spot mock mode clearly
            lines = translated.split("\n")
            for idx, line in enumerate(lines):
                if line.strip():
                    lines[idx] = f"[MOCK-VI] {line}"
                    break
            translated = "\n".join(lines)

        return BackendResult(text=translated, model=model or "mock-v1")
