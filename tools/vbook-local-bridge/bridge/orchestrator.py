"""Translation orchestrator: coalescing, cache, glossary, chunking, repair and validation."""

from __future__ import annotations

import hashlib
import json
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any

from .backends import BackendAdapter, BackendError
from .backends.antigravity import AntigravityBackend
from .backends.gemini import GeminiBackend
from .backends.mock import MockBackend
from .backends.openai_compat import OpenAICompatBackend
from .chunker import (
    TextChunk,
    extract_tail_context,
    format_numbered_lines,
    join_chunks,
    normalize_newlines,
    parse_numbered_lines,
    split_chunks,
    split_toc_chunks,
)
from .config import BridgeConfig, ResolvedProfile
from .glossary import GlossaryEngine, format_glossary_prompt
from .hanviet import local_repair_han
from .profiler import (
    build_book_analysis_prompt,
    build_rolling_glossary_prompt,
    parse_book_analysis_response,
    parse_rolling_glossary_response,
)
from .prompts import build_repair_prompt, build_system_prompt
from .storage import BridgeStorage
from .validator import (
    apply_repairs,
    find_remaining_han_spans,
    is_complex_chinese_chunk,
    parse_repair_response,
    validate_translation,
)


@dataclass
class _InFlightSlot:
    event: threading.Event
    result: dict[str, Any] | None = None
    error: Exception | None = None


def compute_cache_key(
    *,
    prompt_version: str,
    normalized_text: str,
    src_lang: str,
    dst_lang: str,
    source_type: str,
    resolved_backend: str,
    resolved_model: str,
    style_id: str,
    custom_instruction: str,
    glossary_hash: str,
    book_profile_prompt: str = "",
    style_instruction: str = "",
) -> str:
    payload = [
        prompt_version,
        normalized_text,
        src_lang,
        dst_lang,
        source_type,
        resolved_backend,
        resolved_model,
        style_id,
        custom_instruction,
        glossary_hash,
        book_profile_prompt,
    ]
    if style_instruction:
        payload.append(style_instruction)
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


class TranslationOrchestrator:
    def __init__(
        self,
        config: BridgeConfig,
        storage: BridgeStorage,
        backends: dict[str, BackendAdapter] | None = None,
    ) -> None:
        self.config = config
        self.storage = storage
        self.glossary = GlossaryEngine(
            storage, max_terms=int(config.translation.get("max_glossary_terms", 100))
        )
        if backends is not None:
            self.backends = backends
        else:
            self.backends = {
                "gemini": GeminiBackend(config.backends.get("gemini")),
                "openai_compat": OpenAICompatBackend(config.backends.get("openai_compat")),
                "antigravity": AntigravityBackend(
                    config.backends.get("antigravity"), base_dir=config.base_dir
                ),
                "mock": MockBackend(config.backends.get("mock")),
            }
        self._inflight_lock = threading.Lock()
        self._inflight: dict[str, _InFlightSlot] = {}
        self._prefetch_lock = threading.Lock()
        self._prefetch_pending: set[str] = set()
        self._prefetch_max_pending = 12
        self._prefetch_max_items = 5
        self._closed = False
        self._prefetch_executor = ThreadPoolExecutor(
            max_workers=1, thread_name_prefix="vbook-prefetch"
        )

    def backend_statuses(self) -> dict[str, str]:
        return {name: adapter.status() for name, adapter in self.backends.items()}

    def _remaining_time(self, deadline: float) -> float:
        rem = deadline - time.monotonic()
        if rem <= 0.5:
            raise BackendError(
                "REQUEST_DEADLINE_EXCEEDED",
                "Tổng thời gian xử lý bản dịch vượt giới hạn deadline của Bridge.",
                status_code=504,
                retryable=True,
            )
        return rem

    def _call_with_retry(
        self,
        adapter: BackendAdapter,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        deadline: float,
        glossary: list[dict[str, Any]],
        mode: str = "translate",
        max_retries: int | None = None,
    ) -> str:
        retries = int(self.config.translation.get("max_retries", 2)) if max_retries is None else max_retries
        last_err: Exception | None = None
        for attempt in range(retries + 1):
            rem = self._remaining_time(deadline)
            cfg_timeout = float(adapter.config.get("timeout_sec", 60))
            call_timeout = min(cfg_timeout, rem)
            try:
                res = adapter.translate(
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    model=model,
                    timeout_sec=call_timeout,
                    glossary=glossary,
                    mode=mode,
                )
                return res.text
            except BackendError as exc:
                last_err = exc
                if not exc.retryable or attempt >= retries:
                    raise
                backoff = min(2.0 * (attempt + 1), max(0.0, self._remaining_time(deadline) - 1.0))
                if backoff > 0:
                    time.sleep(min(backoff, 4.0))
        if last_err:
            raise last_err
        raise BackendError("BACKEND_FAILED", "Backend thất bại không rõ nguyên nhân.")

    def _repair_han_leftovers(
        self,
        adapter: BackendAdapter,
        text: str,
        *,
        dst_lang: str,
        glossary: list[dict[str, Any]],
        glossary_prompt: str,
        model: str,
        deadline: float,
    ) -> tuple[str, int, int]:
        if not (dst_lang or "").lower().startswith("vi"):
            return text, 0, 0

        # Step 1: fast local repair using glossary + Hán–Việt dictionary (0 tokens, 0 latency)
        max_span_len = int(self.config.translation.get("local_hanviet_max_span", 4))
        repaired_local, local_cnt, remaining_chars = local_repair_han(
            text, glossary=glossary, max_span_len=max_span_len
        )

        if not self.config.translation.get("repair_remaining_han", True):
            return repaired_local, local_cnt, 0
        if remaining_chars == 0:
            return repaired_local, local_cnt, 0

        spans = find_remaining_han_spans(repaired_local, max_spans=30, context_radius=80)
        if not spans:
            return repaired_local, local_cnt, 0

        min_llm_chars = int(self.config.translation.get("llm_repair_min_han_chars", 4))
        has_long_span = any(len(s["src"]) > max_span_len for s in spans)
        if remaining_chars < min_llm_chars and not has_long_span:
            return repaired_local, local_cnt, 0

        try:
            rem = self._remaining_time(deadline)
            if rem < 3.0:
                return repaired_local, local_cnt, 0
            sys_prompt, usr_prompt = build_repair_prompt(
                spans, dst_lang, glossary_prompt=glossary_prompt, wrap_tags=adapter.wrap_tags
            )
            raw_repair = self._call_with_retry(
                adapter,
                system_prompt=sys_prompt,
                user_prompt=usr_prompt,
                model=model,
                deadline=deadline,
                glossary=glossary,
                mode="repair",
                max_retries=0,
            )
            repairs = parse_repair_response(raw_repair)
            final_text, llm_cnt = apply_repairs(repaired_local, repairs)
            return final_text, local_cnt, llm_cnt
        except Exception:
            # Repair is best-effort; never corrupt the translated text on repair failure
            return repaired_local, local_cnt, 0

    def _resolve_smart_tiers(
        self, resolved: ResolvedProfile
    ) -> tuple[tuple[str, BackendAdapter, str], tuple[str, BackendAdapter, str], tuple[str, BackendAdapter, str]]:
        def _bind(pid: str) -> tuple[str, BackendAdapter, str]:
            rp = self.config.resolve_profile(pid)
            if rp.backend == "smart":
                raise BackendError("INVALID_SMART_CHAIN", f"Smart profile cannot nest: {pid}", status_code=400)
            ad = self.backends.get(rp.backend)
            if ad is None:
                raise BackendError("UNKNOWN_BACKEND", f"Backend không tồn tại: {rp.backend}", status_code=400)
            return rp.backend, ad, rp.model

        fast_id = resolved.fast_profile or "antigravity-lite"
        esc_id = resolved.escalate_profile or fast_id
        high_id = resolved.high_profile or esc_id
        return _bind(fast_id), _bind(esc_id), _bind(high_id)

    def _translate_prose_chunk_smart(
        self,
        tiers: tuple[tuple[str, BackendAdapter, str], tuple[str, BackendAdapter, str], tuple[str, BackendAdapter, str]],
        chunk_text: str,
        *,
        src_lang: str,
        dst_lang: str,
        source_type: str,
        style_id: str,
        style_instruction: str = "",
        glossary: list[dict[str, Any]],
        glossary_prompt: str,
        tail_context: str,
        book_profile_prompt: str,
        custom_instruction: str,
        book_title: str,
        book_author: str,
        deadline: float,
        chunk_label: str,
    ) -> tuple[str, int, int, list[str], str]:
        if not chunk_text.strip():
            return chunk_text, 0, 0, [], ""

        fast_b, fast_ad, fast_m = tiers[0]
        esc_b, esc_ad, esc_m = tiers[1]
        high_b, high_ad, high_m = tiers[2]
        han_threshold = int(self.config.translation.get("smart_escalate_han_threshold", 12))

        routed: list[str] = []
        reason = ""
        is_complex, complex_reason = is_complex_chinese_chunk(chunk_text)
        if is_complex:
            plan = [("escalate", esc_ad, esc_m), ("high", high_ad, high_m)]
            reason = complex_reason
        else:
            plan = [("fast", fast_ad, fast_m), ("escalate", esc_ad, esc_m), ("high", high_ad, high_m)]

        # Deduplicate adjacent identical (adapter, model)
        dedup_plan: list[tuple[str, BackendAdapter, str]] = []
        for entry in plan:
            if dedup_plan and dedup_plan[-1][1] is entry[1] and dedup_plan[-1][2] == entry[2]:
                continue
            dedup_plan.append(entry)

        best_text = ""
        local_total = 0
        llm_total = 0
        last_err: Exception | None = None

        for idx, (tier_name, ad, model_id) in enumerate(dedup_plan):
            has_next = idx + 1 < len(dedup_plan)
            routed.append(model_id or tier_name)
            sys_prompt = build_system_prompt(
                src_lang=src_lang,
                dst_lang=dst_lang,
                source_type=source_type,
                style_id=style_id,
                style_instruction=style_instruction,
                book_profile_prompt=book_profile_prompt,
                glossary_prompt=glossary_prompt,
                tail_context=tail_context,
                custom_instruction=custom_instruction,
                book_title=book_title,
                book_author=book_author,
                wrap_tags=ad.wrap_tags,
            )
            if idx > 0 and reason:
                sys_prompt += (
                    f"\n\nLƯU Ý CHẤT LƯỢNG: Đoạn này được nâng cấp xử lý ({reason}). "
                    f"Hãy dịch TOÀN BỘ mượt mà sang {dst_lang}, không bỏ sót chữ Hán."
                )
            try:
                translated = self._call_with_retry(
                    ad,
                    system_prompt=sys_prompt,
                    user_prompt=chunk_text,
                    model=model_id,
                    deadline=deadline,
                    glossary=glossary,
                    mode="translate",
                    max_retries=0 if has_next else None,
                )
            except BackendError as exc:
                last_err = exc
                if has_next and exc.code not in ("REQUEST_DEADLINE_EXCEEDED",):
                    reason = reason or exc.code
                    continue
                raise

            # Fast tier: check local repair first; if severe Han leftover, escalate immediately
            if tier_name == "fast" and has_next:
                max_span_len = int(self.config.translation.get("local_hanviet_max_span", 4))
                repaired_local, loc_cnt, rem_chars = local_repair_han(
                    translated, glossary=glossary, max_span_len=max_span_len
                )
                vr_fast = validate_translation(
                    chunk_text, repaired_local, dst_lang=dst_lang, source_type=source_type
                )
                if not vr_fast.ok:
                    reason = vr_fast.reason
                    best_text = repaired_local
                    local_total += loc_cnt
                    continue
                if rem_chars >= han_threshold:
                    reason = f"high_remaining_han:{rem_chars}"
                    best_text = repaired_local
                    local_total += loc_cnt
                    continue
                # Good enough on fast tier — finish lightweight LLM repair if needed
                final_txt, loc2, llm2 = self._repair_han_leftovers(
                    ad,
                    repaired_local,
                    dst_lang=dst_lang,
                    glossary=glossary,
                    glossary_prompt=glossary_prompt,
                    model=model_id,
                    deadline=deadline,
                )
                return final_txt, local_total + loc_cnt + loc2, llm_total + llm2, routed, reason

            repaired_text, loc_cnt, llm_cnt = self._repair_han_leftovers(
                ad,
                translated,
                dst_lang=dst_lang,
                glossary=glossary,
                glossary_prompt=glossary_prompt,
                model=model_id,
                deadline=deadline,
            )
            local_total += loc_cnt
            llm_total += llm_cnt
            vr = validate_translation(
                chunk_text, repaired_text, dst_lang=dst_lang, source_type=source_type
            )
            if vr.ok:
                return repaired_text, local_total, llm_total, routed, reason
            best_text = repaired_text
            reason = vr.reason

        if last_err and not best_text:
            raise BackendError(
                last_err.code if isinstance(last_err, BackendError) else "SMART_FAILED",
                f"{last_err} ({chunk_label})",
                status_code=502,
                retryable=True,
            )
        raise BackendError(
            "INVALID_TRANSLATION_OUTPUT",
            f"Bản dịch Smart Router không đạt kiểm tra ({reason}) tại {chunk_label}.",
            status_code=502,
            retryable=True,
        )

    def _translate_prose_chunk(
        self,
        adapter: BackendAdapter,
        chunk_text: str,
        *,
        src_lang: str,
        dst_lang: str,
        source_type: str,
        style_id: str,
        style_instruction: str = "",
        glossary: list[dict[str, Any]],
        glossary_prompt: str,
        tail_context: str,
        book_profile_prompt: str,
        custom_instruction: str,
        book_title: str,
        book_author: str,
        model: str,
        deadline: float,
        chunk_label: str,
    ) -> tuple[str, int, int]:
        if not chunk_text.strip():
            return chunk_text, 0, 0

        base_sys = build_system_prompt(
            src_lang=src_lang,
            dst_lang=dst_lang,
            source_type=source_type,
            style_id=style_id,
            style_instruction=style_instruction,
            book_profile_prompt=book_profile_prompt,
            glossary_prompt=glossary_prompt,
            tail_context=tail_context,
            custom_instruction=custom_instruction,
            book_title=book_title,
            book_author=book_author,
            wrap_tags=adapter.wrap_tags,
        )

        # Allow 1 extra strict retry if validation rejects untranslated/truncated/looped output
        last_reason = ""
        local_repaired_total = 0
        llm_repaired_total = 0
        for val_attempt in range(2):
            sys_prompt = base_sys
            if val_attempt == 1:
                sys_prompt += (
                    "\n\nLƯU Ý KHẮC PHỤC: Lần trước đầu ra bị lỗi ("
                    + last_reason
                    + "). Bắt buộc dịch TOÀN BỘ sang "
                    + dst_lang
                    + ", không để sót nguyên văn tiếng Trung, không lặp câu và không cắt ngắn."
                )
            try:
                translated = self._call_with_retry(
                    adapter,
                    system_prompt=sys_prompt,
                    user_prompt=chunk_text,
                    model=model,
                    deadline=deadline,
                    glossary=glossary,
                    mode="translate",
                )
            except BackendError as exc:
                raise BackendError(
                    exc.code,
                    f"{exc.message} ({chunk_label})",
                    status_code=exc.status_code,
                    retryable=exc.retryable,
                )

            # Repair leftover Han spans locally first, then LLM only if needed
            repaired_text, loc_cnt, llm_cnt = self._repair_han_leftovers(
                adapter,
                translated,
                dst_lang=dst_lang,
                glossary=glossary,
                glossary_prompt=glossary_prompt,
                model=model,
                deadline=deadline,
            )
            local_repaired_total += loc_cnt
            llm_repaired_total += llm_cnt

            vr = validate_translation(
                chunk_text, repaired_text, dst_lang=dst_lang, source_type=source_type
            )
            if vr.ok:
                return repaired_text, local_repaired_total, llm_repaired_total
            last_reason = vr.reason

        raise BackendError(
            "INVALID_TRANSLATION_OUTPUT",
            f"Bản dịch không đạt kiểm tra chất lượng ({last_reason}) tại {chunk_label}.",
            status_code=502,
            retryable=True,
        )

    def _translate_toc(
        self,
        adapter: BackendAdapter,
        text: str,
        *,
        src_lang: str,
        dst_lang: str,
        style_id: str,
        style_instruction: str = "",
        glossary: list[dict[str, Any]],
        glossary_prompt: str,
        book_profile_prompt: str,
        custom_instruction: str,
        book_title: str,
        book_author: str,
        model: str,
        deadline: float,
    ) -> tuple[str, int, int, int]:
        max_lines = int(self.config.translation.get("max_toc_lines_per_chunk", 80))
        max_chars = int(self.config.translation.get("max_toc_chars_per_chunk", 4000))
        toc_chunks = split_toc_chunks(text, max_lines=max_lines, max_chars=max_chars)
        sys_prompt = build_system_prompt(
            src_lang=src_lang,
            dst_lang=dst_lang,
            source_type="tableOfContent",
            style_id=style_id,
            style_instruction=style_instruction,
            book_profile_prompt=book_profile_prompt,
            glossary_prompt=glossary_prompt,
            custom_instruction=custom_instruction,
            book_title=book_title,
            book_author=book_author,
            wrap_tags=adapter.wrap_tags,
        )

        out_lines: list[str] = []
        local_repaired_total = 0
        llm_repaired_total = 0
        for idx, lines in enumerate(toc_chunks, start=1):
            numbered = format_numbered_lines(lines)
            raw_out = self._call_with_retry(
                adapter,
                system_prompt=sys_prompt,
                user_prompt=numbered,
                model=model,
                deadline=deadline,
                glossary=glossary,
                mode="translate",
            )
            parsed = parse_numbered_lines(raw_out, len(lines))
            if parsed is None:
                # Fallback: check exact line count without prefixes
                plain_lines = [ln.strip() for ln in normalize_newlines(raw_out).split("\n")]
                if len(plain_lines) == len(lines):
                    parsed = plain_lines
                else:
                    raise BackendError(
                        "TOC_LINE_MISMATCH",
                        f"Số dòng mục lục trả về không khớp tại chunk {idx}/{len(toc_chunks)}.",
                        status_code=502,
                        retryable=True,
                    )
            joined = "\n".join(parsed)
            repaired_joined, loc_cnt, llm_cnt = self._repair_han_leftovers(
                adapter,
                joined,
                dst_lang=dst_lang,
                glossary=glossary,
                glossary_prompt=glossary_prompt,
                model=model,
                deadline=deadline,
            )
            local_repaired_total += loc_cnt
            llm_repaired_total += llm_cnt
            out_lines.extend(repaired_joined.split("\n"))

        return "\n".join(out_lines), len(toc_chunks), local_repaired_total, llm_repaired_total

    def _run_translation(
        self,
        *,
        normalized_text: str,
        src_lang: str,
        dst_lang: str,
        source_type: str,
        style_id: str,
        style_instruction: str = "",
        book_id: str,
        book_title: str,
        book_author: str,
        matched_glossary: list[dict[str, Any]],
        glossary_hash: str,
        book_profile_prompt: str,
        custom_instruction: str,
        backend_name: str,
        model_id: str,
        resolved_profile: ResolvedProfile | None,
        cache_key: str,
        prompt_version: str,
        bypass_cache: bool,
    ) -> dict[str, Any]:
        started = time.monotonic()

        if not bypass_cache:
            cached = self.storage.get_cache(cache_key)
            if cached is not None:
                meta = dict(cached.get("meta") or {})
                meta["cache_key"] = cache_key
                meta["elapsed_ms"] = int((time.monotonic() - started) * 1000)
                return {
                    "ok": True,
                    "text": cached["translated_text"],
                    "cached": True,
                    "meta": meta,
                }

        is_smart = backend_name == "smart"
        smart_tiers = None
        if is_smart:
            if resolved_profile is None:
                raise BackendError("UNKNOWN_BACKEND", "Thiếu cấu hình Smart Router.", status_code=400)
            smart_tiers = self._resolve_smart_tiers(resolved_profile)
            adapter = smart_tiers[0][1]
            toc_model_id = smart_tiers[0][2]
        else:
            adapter = self.backends.get(backend_name)
            toc_model_id = model_id
            if adapter is None:
                raise BackendError(
                    "UNKNOWN_BACKEND",
                    f"Backend không tồn tại: {backend_name}",
                    status_code=400,
                )

        deadline = started + float(self.config.server.get("request_deadline_sec", 150))
        glossary_prompt = format_glossary_prompt(matched_glossary)
        local_repaired_han = 0
        llm_repaired_han = 0
        routed_models: list[str] = []
        escalation_reasons: list[str] = []

        if source_type == "tableOfContent":
            final_text, chunk_count, local_repaired_han, llm_repaired_han = self._translate_toc(
                adapter,
                normalized_text,
                src_lang=src_lang,
                dst_lang=dst_lang,
                style_id=style_id,
                style_instruction=style_instruction,
                glossary=matched_glossary,
                glossary_prompt=glossary_prompt,
                book_profile_prompt=book_profile_prompt,
                custom_instruction=custom_instruction,
                book_title=book_title,
                book_author=book_author,
                model=toc_model_id,
                deadline=deadline,
            )
            routed_models = [toc_model_id or backend_name]
        else:
            max_weight = float(self.config.translation.get("max_chunk_weight", 7500))
            chunks = split_chunks(normalized_text, max_weight=max_weight)
            chunk_count = len(chunks)
            parallel = int(self.config.translation.get("parallel_chunks", 1))

            if parallel > 1 and chunk_count > 3:
                def _worker(args: tuple[int, TextChunk]) -> tuple[TextChunk, int, int, list[str], str]:
                    i, ch = args
                    if is_smart and smart_tiers is not None:
                        out_txt, loc_r, llm_r, r_models, r_reason = self._translate_prose_chunk_smart(
                            smart_tiers,
                            ch.text,
                            src_lang=src_lang,
                            dst_lang=dst_lang,
                            source_type=source_type,
                            style_id=style_id,
                            style_instruction=style_instruction,
                            glossary=matched_glossary,
                            glossary_prompt=glossary_prompt,
                            tail_context="",
                            book_profile_prompt=book_profile_prompt,
                            custom_instruction=custom_instruction,
                            book_title=book_title,
                            book_author=book_author,
                            deadline=deadline,
                            chunk_label=f"chunk {i + 1}/{chunk_count}",
                        )
                        return TextChunk(text=out_txt, separator_before=ch.separator_before), loc_r, llm_r, r_models, r_reason
                    out_txt, loc_r, llm_r = self._translate_prose_chunk(
                        adapter,
                        ch.text,
                        src_lang=src_lang,
                        dst_lang=dst_lang,
                        source_type=source_type,
                        style_id=style_id,
                        style_instruction=style_instruction,
                        glossary=matched_glossary,
                        glossary_prompt=glossary_prompt,
                        tail_context="",
                        book_profile_prompt=book_profile_prompt,
                        custom_instruction=custom_instruction,
                        book_title=book_title,
                        book_author=book_author,
                        model=model_id,
                        deadline=deadline,
                        chunk_label=f"chunk {i + 1}/{chunk_count}",
                    )
                    return TextChunk(text=out_txt, separator_before=ch.separator_before), loc_r, llm_r, [model_id or backend_name], ""

                with ThreadPoolExecutor(max_workers=min(parallel, chunk_count)) as pool:
                    results = list(pool.map(_worker, enumerate(chunks)))
                translated_chunks = [r[0] for r in results]
                local_repaired_han = sum(r[1] for r in results)
                llm_repaired_han = sum(r[2] for r in results)
                for r in results:
                    for rm in r[3]:
                        if rm not in routed_models:
                            routed_models.append(rm)
                    if r[4]:
                        escalation_reasons.append(r[4])
            else:
                translated_chunks = []
                tail_context = ""
                for i, ch in enumerate(chunks):
                    if is_smart and smart_tiers is not None:
                        out_txt, loc_r, llm_r, r_models, r_reason = self._translate_prose_chunk_smart(
                            smart_tiers,
                            ch.text,
                            src_lang=src_lang,
                            dst_lang=dst_lang,
                            source_type=source_type,
                            style_id=style_id,
                            style_instruction=style_instruction,
                            glossary=matched_glossary,
                            glossary_prompt=glossary_prompt,
                            tail_context=tail_context if i > 0 else "",
                            book_profile_prompt=book_profile_prompt,
                            custom_instruction=custom_instruction,
                            book_title=book_title,
                            book_author=book_author,
                            deadline=deadline,
                            chunk_label=f"chunk {i + 1}/{chunk_count}",
                        )
                        for rm in r_models:
                            if rm not in routed_models:
                                routed_models.append(rm)
                        if r_reason:
                            escalation_reasons.append(r_reason)
                    else:
                        out_txt, loc_r, llm_r = self._translate_prose_chunk(
                            adapter,
                            ch.text,
                            src_lang=src_lang,
                            dst_lang=dst_lang,
                            source_type=source_type,
                            style_id=style_id,
                            style_instruction=style_instruction,
                            glossary=matched_glossary,
                            glossary_prompt=glossary_prompt,
                            tail_context=tail_context if i > 0 else "",
                            book_profile_prompt=book_profile_prompt,
                            custom_instruction=custom_instruction,
                            book_title=book_title,
                            book_author=book_author,
                            model=model_id,
                            deadline=deadline,
                            chunk_label=f"chunk {i + 1}/{chunk_count}",
                        )
                        if (model_id or backend_name) not in routed_models:
                            routed_models.append(model_id or backend_name)
                    local_repaired_han += loc_r
                    llm_repaired_han += llm_r
                    translated_chunks.append(
                        TextChunk(text=out_txt, separator_before=ch.separator_before)
                    )
                    tail_context = extract_tail_context(out_txt)

            final_text = join_chunks(translated_chunks)

        elapsed_ms = int((time.monotonic() - started) * 1000)
        repaired_total = local_repaired_han + llm_repaired_han
        meta = {
            "backend": backend_name,
            "model": model_id or backend_name,
            "style": style_id,
            "chunks": chunk_count,
            "glossary_hits": len(matched_glossary),
            "book_profile_used": bool(book_profile_prompt),
            "local_repaired_han": local_repaired_han,
            "llm_repaired_han": llm_repaired_han,
            "repaired_han": repaired_total,
            "routed_models": routed_models,
            "escalated": bool(escalation_reasons),
            "escalation_reason": "; ".join(escalation_reasons),
            "elapsed_ms": elapsed_ms,
            "cache_key": cache_key,
        }
        self.storage.put_cache(
            cache_key=cache_key,
            book_id=book_id,
            source_type=source_type,
            src_lang=src_lang,
            dst_lang=dst_lang,
            backend=backend_name,
            model_id=model_id or backend_name,
            style_id=style_id,
            glossary_hash=glossary_hash,
            prompt_version=prompt_version,
            src_chars=len(normalized_text),
            translated_text=final_text,
            meta=meta,
        )
        return {
            "ok": True,
            "text": final_text,
            "cached": False,
            "meta": meta,
        }

    def prefetch_pending_count(self) -> int:
        with self._prefetch_lock:
            return len(self._prefetch_pending)

    def close(self) -> None:
        with self._prefetch_lock:
            self._closed = True
            self._prefetch_pending.clear()
        self._prefetch_executor.shutdown(wait=False, cancel_futures=True)

    def _resolve_request_context(self, payload: dict[str, Any]) -> dict[str, Any]:
        raw_text = payload.get("text")
        if not isinstance(raw_text, str):
            raise BackendError("INVALID_PAYLOAD", "Trường 'text' phải là chuỗi.", status_code=400)
        normalized_text = normalize_newlines(raw_text)
        src_lang = str(payload.get("from") or "auto").strip() or "auto"
        dst_lang = str(payload.get("to") or "vi").strip() or "vi"
        source_type = str(payload.get("source") or "chapterContent").strip() or "chapterContent"
        style_id = str(
            payload.get("style") or self.config.translation.get("default_style") or "huyen-huyen"
        ).strip()
        style_instruction = str(payload.get("style_instruction") or "").strip()
        custom_instruction = str(payload.get("custom_instruction") or "").strip()
        bypass_cache = bool(payload.get("bypass_cache", False))

        book = payload.get("book") if isinstance(payload.get("book"), dict) else {}
        book_id = str(book.get("id") or "").strip()
        book_title = str(book.get("title") or "").strip()
        book_author = str(book.get("author") or "").strip()

        use_book_profile = bool(payload.get("use_book_profile", True))
        stored_profile = (
            self.storage.get_book_profile(book_id)
            if (use_book_profile and book_id)
            else None
        )
        book_profile_prompt = str(
            payload.get("book_profile_prompt")
            or (stored_profile.get("book_prompt") if stored_profile else "")
            or ""
        ).strip()

        payload_glossary = payload.get("book_glossary")
        if not isinstance(payload_glossary, list):
            payload_glossary = []

        try:
            resolved = self.config.resolve_profile(str(payload.get("model") or "auto"))
        except KeyError as exc:
            raise BackendError("UNKNOWN_MODEL", str(exc), status_code=400)

        prompt_version = str(self.config.translation.get("prompt_version") or "v1")
        matched_glossary, glossary_hash = self.glossary.resolve_for_text(
            book_id=book_id,
            text=normalized_text,
            payload_glossary=payload_glossary,
        )
        cache_key = compute_cache_key(
            prompt_version=prompt_version,
            normalized_text=normalized_text,
            src_lang=src_lang,
            dst_lang=dst_lang,
            source_type=source_type,
            resolved_backend=resolved.backend,
            resolved_model=resolved.model,
            style_id=style_id,
            custom_instruction=custom_instruction,
            glossary_hash=glossary_hash,
            book_profile_prompt=book_profile_prompt,
            style_instruction=style_instruction,
        )
        return {
            "normalized_text": normalized_text,
            "src_lang": src_lang,
            "dst_lang": dst_lang,
            "source_type": source_type,
            "style_id": style_id,
            "style_instruction": style_instruction,
            "custom_instruction": custom_instruction,
            "bypass_cache": bypass_cache,
            "book_id": book_id,
            "book_title": book_title,
            "book_author": book_author,
            "book_profile_prompt": book_profile_prompt,
            "resolved": resolved,
            "prompt_version": prompt_version,
            "matched_glossary": matched_glossary,
            "glossary_hash": glossary_hash,
            "cache_key": cache_key,
        }

    def _run_prefetch_job(self, cache_key: str, item_payload: dict[str, Any]) -> None:
        try:
            self.translate(item_payload)
        except Exception as exc:
            logging.getLogger("vbook_bridge").warning(
                "Prefetch failed for key=%s: %s", cache_key[:12], exc
            )
        finally:
            with self._prefetch_lock:
                self._prefetch_pending.discard(cache_key)

    def schedule_prefetch(
        self,
        base_payload: dict[str, Any],
        items: list[dict[str, Any]],
    ) -> dict[str, int]:
        summary = {
            "queued": 0,
            "skipped_cached": 0,
            "skipped_inflight": 0,
            "skipped_limit": 0,
        }
        if not isinstance(items, list) or not items:
            return summary

        base_book = base_payload.get("book") if isinstance(base_payload.get("book"), dict) else {}
        base_from = str(base_payload.get("from") or "auto").strip() or "auto"
        base_to = str(base_payload.get("to") or "vi").strip() or "vi"
        base_source = str(base_payload.get("source") or "chapterContent").strip() or "chapterContent"
        base_model = str(base_payload.get("model") or "auto").strip() or "auto"
        base_style = str(
            base_payload.get("style") or self.config.translation.get("default_style") or "huyen-huyen"
        ).strip()
        base_style_instr = str(base_payload.get("style_instruction") or "").strip()
        base_use_profile = bool(base_payload.get("use_book_profile", True))
        base_custom = str(base_payload.get("custom_instruction") or "").strip()
        base_profile_prompt = str(base_payload.get("book_profile_prompt") or "").strip()

        for raw_item in items[: self._prefetch_max_items]:
            if not isinstance(raw_item, dict):
                continue
            item_text = raw_item.get("text")
            if not isinstance(item_text, str) or not item_text.strip():
                continue
            if len(item_text) > 40000:
                summary["skipped_limit"] += 1
                continue

            item_glossary = raw_item.get("book_glossary")
            if not isinstance(item_glossary, list):
                item_glossary = []

            item_payload: dict[str, Any] = {
                "text": item_text,
                "from": str(raw_item.get("from") or base_from).strip() or base_from,
                "to": str(raw_item.get("to") or base_to).strip() or base_to,
                "source": str(raw_item.get("source") or base_source).strip() or base_source,
                "model": str(raw_item.get("model") or base_model).strip() or base_model,
                "style": str(raw_item.get("style") or base_style).strip() or base_style,
                "book": raw_item.get("book") if isinstance(raw_item.get("book"), dict) else base_book,
                "book_glossary": item_glossary,
                "use_book_profile": base_use_profile,
                "custom_instruction": base_custom,
                "bypass_cache": False,
            }
            if base_style_instr:
                item_payload["style_instruction"] = base_style_instr
            if base_profile_prompt:
                item_payload["book_profile_prompt"] = base_profile_prompt

            try:
                ctx = self._resolve_request_context(item_payload)
            except BackendError:
                continue

            cache_key = ctx["cache_key"]
            if self.storage.get_cache(cache_key) is not None:
                summary["skipped_cached"] += 1
                continue

            with self._inflight_lock:
                in_flight = cache_key in self._inflight
            if in_flight:
                summary["skipped_inflight"] += 1
                continue

            with self._prefetch_lock:
                if self._closed:
                    summary["skipped_limit"] += 1
                    break
                if cache_key in self._prefetch_pending:
                    summary["skipped_inflight"] += 1
                    continue
                if len(self._prefetch_pending) >= self._prefetch_max_pending:
                    summary["skipped_limit"] += 1
                    continue
                self._prefetch_pending.add(cache_key)

            try:
                self._prefetch_executor.submit(self._run_prefetch_job, cache_key, item_payload)
                summary["queued"] += 1
            except RuntimeError:
                with self._prefetch_lock:
                    self._prefetch_pending.discard(cache_key)
                summary["skipped_limit"] += 1

        if len(items) > self._prefetch_max_items:
            summary["skipped_limit"] += len(items) - self._prefetch_max_items
        return summary

    def translate(self, payload: dict[str, Any]) -> dict[str, Any]:
        raw_text = payload.get("text")
        if not isinstance(raw_text, str):
            raise BackendError("INVALID_PAYLOAD", "Trường 'text' phải là chuỗi.", status_code=400)

        normalized_text = normalize_newlines(raw_text)
        if not normalized_text.strip():
            return {
                "ok": True,
                "text": normalized_text,
                "cached": False,
                "meta": {
                    "backend": "none",
                    "model": "none",
                    "chunks": 0,
                    "glossary_hits": 0,
                    "repaired_han": 0,
                    "elapsed_ms": 0,
                    "cache_key": "",
                },
            }

        ctx = self._resolve_request_context(payload)
        normalized_text = ctx["normalized_text"]
        src_lang = ctx["src_lang"]
        dst_lang = ctx["dst_lang"]
        source_type = ctx["source_type"]
        style_id = ctx["style_id"]
        style_instruction = ctx["style_instruction"]
        custom_instruction = ctx["custom_instruction"]
        bypass_cache = ctx["bypass_cache"]
        book_id = ctx["book_id"]
        book_title = ctx["book_title"]
        book_author = ctx["book_author"]
        book_profile_prompt = ctx["book_profile_prompt"]
        resolved = ctx["resolved"]
        prompt_version = ctx["prompt_version"]
        matched_glossary = ctx["matched_glossary"]
        glossary_hash = ctx["glossary_hash"]
        cache_key = ctx["cache_key"]

        # Fast-path cache check before joining/creating in-flight slot
        if not bypass_cache:
            cached = self.storage.get_cache(cache_key)
            if cached is not None:
                meta = dict(cached.get("meta") or {})
                meta["cache_key"] = cache_key
                meta["elapsed_ms"] = 0
                return {
                    "ok": True,
                    "text": cached["translated_text"],
                    "cached": True,
                    "meta": meta,
                }

        # In-flight request coalescing for identical cache keys
        if not bypass_cache:
            with self._inflight_lock:
                existing = self._inflight.get(cache_key)
                if existing is not None:
                    slot = existing
                    is_leader = False
                else:
                    slot = _InFlightSlot(event=threading.Event())
                    self._inflight[cache_key] = slot
                    is_leader = True

            if not is_leader:
                wait_timeout = float(self.config.server.get("request_deadline_sec", 150)) + 5.0
                if not slot.event.wait(timeout=wait_timeout):
                    raise BackendError(
                        "COALESCE_TIMEOUT",
                        "Chờ request trùng lặp quá thời gian cho phép.",
                        status_code=504,
                        retryable=True,
                    )
                if slot.error is not None:
                    raise slot.error
                if slot.result is not None:
                    res_copy = dict(slot.result)
                    res_copy["cached"] = True
                    res_meta = dict(res_copy.get("meta") or {})
                    res_meta["coalesced"] = True
                    res_copy["meta"] = res_meta
                    return res_copy

            try:
                result = self._run_translation(
                    normalized_text=normalized_text,
                    src_lang=src_lang,
                    dst_lang=dst_lang,
                    source_type=source_type,
                    style_id=style_id,
                    style_instruction=style_instruction,
                    book_id=book_id,
                    book_title=book_title,
                    book_author=book_author,
                    matched_glossary=matched_glossary,
                    glossary_hash=glossary_hash,
                    book_profile_prompt=book_profile_prompt,
                    custom_instruction=custom_instruction,
                    backend_name=resolved.backend,
                    model_id=resolved.model,
                    resolved_profile=resolved,
                    cache_key=cache_key,
                    prompt_version=prompt_version,
                    bypass_cache=False,
                )
                slot.result = result
                return result
            except Exception as exc:
                slot.error = exc
                raise
            finally:
                with self._inflight_lock:
                    self._inflight.pop(cache_key, None)
                slot.event.set()

        # bypass_cache=True always executes freshly
        return self._run_translation(
            normalized_text=normalized_text,
            src_lang=src_lang,
            dst_lang=dst_lang,
            source_type=source_type,
            style_id=style_id,
            style_instruction=style_instruction,
            book_id=book_id,
            book_title=book_title,
            book_author=book_author,
            matched_glossary=matched_glossary,
            glossary_hash=glossary_hash,
            book_profile_prompt=book_profile_prompt,
            custom_instruction=custom_instruction,
            backend_name=resolved.backend,
            model_id=resolved.model,
            resolved_profile=resolved,
            cache_key=cache_key,
            prompt_version=prompt_version,
            bypass_cache=True,
        )

    def analyze_book(self, payload: dict[str, Any]) -> dict[str, Any]:
        started = time.monotonic()
        book_id = str(payload.get("book_id") or "").strip()
        if not book_id:
            raise BackendError("INVALID_PAYLOAD", "Thiếu 'book_id' để lập hồ sơ truyện.", status_code=400)

        title = str(payload.get("title") or "").strip()
        author = str(payload.get("author") or "").strip()
        description = str(payload.get("description") or "").strip()
        toc_titles = payload.get("toc_titles")
        if not isinstance(toc_titles, list):
            toc_titles = []
        sample_chapters = payload.get("sample_chapters")
        if not isinstance(sample_chapters, list):
            sample_chapters = []

        if not (title or description or toc_titles or sample_chapters):
            raise BackendError(
                "EMPTY_ANALYSIS_INPUT",
                "Cần ít nhất tên truyện, văn án, mục lục hoặc chương mẫu để phân tích.",
                status_code=400,
            )

        mode = str(payload.get("mode") or "merge").strip().lower()
        if mode not in ("merge", "replace", "rolling_glossary"):
            mode = "merge"

        existing_profile = (
            self.storage.get_book_profile(book_id)
            if mode in ("merge", "rolling_glossary")
            else None
        )
        # Auto-upgrade rolling_glossary to full profile build when no profile exists yet
        if mode == "rolling_glossary" and existing_profile is None:
            mode = "merge"

        default_model_key = "rolling_glossary_profile" if mode == "rolling_glossary" else "profiler_profile"
        default_model_val = "antigravity-flash" if mode == "rolling_glossary" else "antigravity-pro"
        requested_model = str(
            payload.get("model") or self.config.translation.get(default_model_key) or default_model_val
        ).strip()
        try:
            resolved = self.config.resolve_profile(requested_model)
        except KeyError as exc:
            raise BackendError("UNKNOWN_MODEL", str(exc), status_code=400)

        if resolved.backend == "smart":
            target_id = resolved.escalate_profile or resolved.high_profile or resolved.fast_profile
            resolved = self.config.resolve_profile(target_id)

        adapter = self.backends.get(resolved.backend)
        if adapter is None:
            raise BackendError(
                "UNKNOWN_BACKEND",
                f"Backend không tồn tại: {resolved.backend}",
                status_code=400,
            )

        existing_glossary: list[dict[str, Any]] = []
        if mode in ("merge", "rolling_glossary"):
            existing_glossary = self.storage.list_glossary(book_id, limit=500)

        deadline = started + max(180.0, float(self.config.server.get("request_deadline_sec", 150)))

        if mode == "rolling_glossary":
            existing_srcs = {str(it["src"]) for it in existing_glossary}
            new_items: list[dict[str, Any]] | None = None
            last_parse_err = ""
            for attempt in range(2):
                sys_prompt, usr_prompt = build_rolling_glossary_prompt(
                    title=title or str((existing_profile or {}).get("title") or ""),
                    author=author or str((existing_profile or {}).get("author") or ""),
                    sample_chapters=sample_chapters,
                    existing_glossary=existing_glossary,
                    wrap_tags=adapter.wrap_tags,
                    strict_json_retry=(attempt == 1),
                )
                raw_out = self._call_with_retry(
                    adapter,
                    system_prompt=sys_prompt,
                    user_prompt=usr_prompt,
                    model=resolved.model,
                    deadline=deadline,
                    glossary=existing_glossary,
                    mode="rolling_glossary",
                    max_retries=1,
                )
                try:
                    new_items = parse_rolling_glossary_response(raw_out, existing_srcs=existing_srcs)
                    break
                except ValueError as exc:
                    last_parse_err = str(exc)

            if new_items is None:
                raise BackendError(
                    "INVALID_ANALYSIS_OUTPUT",
                    f"Model trả JSON rolling glossary không hợp lệ: {last_parse_err}",
                    status_code=502,
                    retryable=True,
                )

            glossary_added, glossary_total = self.storage.upsert_glossary(
                book_id, new_items, mode="merge"
            )
            elapsed_ms = int((time.monotonic() - started) * 1000)
            return {
                "ok": True,
                "mode": "rolling_glossary",
                "book_id": book_id,
                "profile": existing_profile,
                "glossary_added": glossary_added,
                "glossary_total": glossary_total,
                "glossary_items": new_items,
                "elapsed_ms": elapsed_ms,
            }

        parsed: dict[str, Any] | None = None
        last_parse_err = ""
        for attempt in range(2):
            sys_prompt, usr_prompt = build_book_analysis_prompt(
                title=title,
                author=author,
                description=description,
                toc_titles=[str(t) for t in toc_titles],
                sample_chapters=sample_chapters,
                existing_profile=existing_profile,
                existing_glossary=existing_glossary,
                wrap_tags=adapter.wrap_tags,
                strict_json_retry=(attempt == 1),
            )
            raw_out = self._call_with_retry(
                adapter,
                system_prompt=sys_prompt,
                user_prompt=usr_prompt,
                model=resolved.model,
                deadline=deadline,
                glossary=existing_glossary,
                mode="analyze",
                max_retries=1,
            )
            try:
                parsed = parse_book_analysis_response(raw_out)
                break
            except ValueError as exc:
                last_parse_err = str(exc)

        if parsed is None:
            raise BackendError(
                "INVALID_ANALYSIS_OUTPUT",
                f"Model trả dữ liệu lập hồ sơ không hợp lệ: {last_parse_err}",
                status_code=502,
                retryable=True,
            )

        final_prompt = parsed["book_prompt"]
        final_style = parsed["suggested_style"]
        final_summary = parsed["summary"]
        final_title = title
        final_author = author
        prev_chapters = int(existing_profile["source_chapters"]) if existing_profile else 0
        if mode == "merge" and existing_profile:
            if not final_prompt:
                final_prompt = str(existing_profile.get("book_prompt") or "")
            if not final_style:
                final_style = str(existing_profile.get("suggested_style") or "")
            if not final_summary:
                final_summary = str(existing_profile.get("summary") or "")
            if not final_title:
                final_title = str(existing_profile.get("title") or "")
            if not final_author:
                final_author = str(existing_profile.get("author") or "")

        valid_sample_count = sum(
            1
            for ch in sample_chapters
            if isinstance(ch, dict) and str(ch.get("content") or ch.get("text") or "").strip()
        )
        profile = self.storage.upsert_book_profile(
            book_id,
            title=final_title,
            author=final_author,
            suggested_style=final_style,
            book_prompt=final_prompt,
            summary=final_summary,
            source_chapters=max(prev_chapters, valid_sample_count),
            model_used=f"{resolved.profile_id} ({resolved.model or resolved.backend})",
        )

        glossary_added, glossary_total = self.storage.upsert_glossary(
            book_id, parsed["glossary"], mode=mode
        )
        elapsed_ms = int((time.monotonic() - started) * 1000)

        return {
            "ok": True,
            "book_id": book_id,
            "profile": profile,
            "glossary_added": glossary_added,
            "glossary_total": glossary_total,
            "glossary_items": parsed["glossary"],
            "elapsed_ms": elapsed_ms,
        }
