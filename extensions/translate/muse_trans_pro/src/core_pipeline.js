// Muse Trans Pro: Linear non-recursive translation pipeline (Muse Trans Pro primary + Dau Offline co-processor).
// Enforces 2-phase Muse warm-up/fast turns, anti-poisoning side-chat purge + rescue,
// offset-safe Dau path, contextual Han repair (Dau -> Muse -> Surgical QT), 3-tier traTu, and shadow sampling.
// Single global symbol: CorePipeline. Strict ES5.
var CorePipeline = (function () {
    function prepareLlmText(raw) {
        var s = CoreEnv.stripInvisibleChars(String(raw || ""));
        if (CoreCfg.cfgBool("filter_web_junk", true)) {
            return CoreLang.filterWebJunkLines(s);
        }
        return s;
    }

    function fmtTraDau(ket) {
        var out = [];
        for (var i = 0; i < ket.length; i++) {
            var k = ket[i];
            if (!k || !k.han) continue;
            var hv = CoreEnv.tryQtTranslate(k.han, "hv", { first_capitalize: false });
            var vp = CoreEnv.tryQtTranslate(k.han, "vp", { first_capitalize: false });
            out.push(
                k.han +
                "\nHán Việt: " + (hv || "?") +
                "\nNghĩa: " + (vp || "?") +
                ((i === 0 && k.cau && k.cau !== k.han) ? ("\nCâu gốc: " + k.cau) : "")
            );
        }
        return out.join("\n\n");
    }

    function fmtTraBus(hits) {
        var out = [];
        for (var i = 0; i < hits.length; i++) {
            var e = hits[i];
            var hv = CoreEnv.tryQtTranslate(e.src, "hv", { first_capitalize: false });
            var vp = CoreEnv.tryQtTranslate(e.src, "vp", { first_capitalize: false });
            var line = e.src + " → " + e.dst + " [" + e.kind + "]";
            if (hv) line += "\nHán Việt: " + hv;
            if (vp) line += "\nVietPhrase: " + vp;
            if (e.note) line += "\nGhi chú: " + e.note;
            out.push(line);
        }
        return out.join("\n\n");
    }

    function traTu(vietPhrase, bookId) {
        var r = DrvDau.tra(vietPhrase, 1500);
        if (r && r.ok && Array.isArray(r.ket) && r.ket.length > 0) {
            return fmtTraDau(r.ket);
        }
        var busHits = CoreMemory.reverseLookup(bookId, vietPhrase);
        if (busHits.length > 0) {
            return fmtTraBus(busHits);
        }
        return "Chương này không dịch bằng Đậu và chưa có cụm này trong bộ nhớ truyện. " +
            "Nếu muốn tra sâu, hãy mở app Đậu translate hoặc thêm vào Nghĩa riêng.";
    }

    function shouldTraTu(text, from, to, source) {
        if (source === "chapterContent") return false;
        if (!text || text.length > 300) return false;
        var f = String(from || "").toLowerCase();
        var t = String(to || "").toLowerCase();
        if (t !== "vi" && t !== "") return false;
        if (f !== "zh" && f !== "zh-cn" && f !== "zh-tw" && f !== "auto" && f !== "" && f !== "vi-convert") return false;
        if (CoreLang.hasHan(text)) return false;
        return CoreLang.hasViDiacritic(text);
    }

    function makeMarker(reason, engineName) {
        if (!CoreCfg.cfgBool("fallback_marker", true)) return "";
        return "\n\n〔Đậu Offline dự phòng — " + reason + ". Tải lại chương để thử lại " + engineName + "〕";
    }

    function runFallbackDau(rawText, bookId, engineName, reason, ctx) {
        if (!CoreEnv.may(ctx, "fallback_dau", 4000)) return null;
        var dRes = DrvDau.translate(rawText, { bookId: bookId }, ctx);
        if (!dRes || !dRes.ok) return null;
        CoreEnv.recordFallback(bookId, { engine: engineName, reason: reason, sample: rawText });
        var marker = makeMarker(reason, engineName);
        return {
            text: dRes.text + marker,
            segments: Array.isArray(dRes.segments) ? dRes.segments : []
        };
    }

    function maybeShadowSample(rawText, bookId, ctx) {
        if (!CoreCfg.cfgBool("shadow_sampling", false)) return;
        if (!bookId || DrvDau.isLikelyDown()) return;
        var ck = "mtp_shadow_cnt:" + bookId;
        var cnt = (parseInt(CoreEnv.privGet(ck) || "0", 10) || 0) + 1;
        CoreEnv.privSet(ck, String(cnt));
        if (cnt < 10) return;
        CoreEnv.privSet(ck, "0");
        if (CoreEnv.remainingMs(ctx) < 12000) return;
        try {
            DrvDau.translate(rawText.substring(0, 1500), { bookId: bookId, locRac: true }, ctx);
        } catch (e) {}
    }

    // Fast 0-cost metadata path (TOC / Detail / Discovery): Dau Offline or QT — never burns Muse side chats!
    function translateMetadata(rawText, from, to, source, ctx) {
        var modeKey = source === "tableOfContent" ? "meta_toc_mode"
            : (source === "detail" ? "meta_detail_mode" : "meta_discovery_mode");
        var mode = CoreCfg.modeId(CoreCfg.cfg(modeKey), source === "detail" ? "dau" : "qt");
        var isZhVi = CoreLang.isZhToVi(from, to);

        if (isZhVi && mode === "dau" && rawText.length <= DrvDau.CHUNK_MAX && rawText.split("\n").length <= 40) {
            var dOut = DrvDau.translate(rawText, { bookId: "" }, ctx);
            if (dOut && dOut.ok && dOut.text) {
                return Response.success(dOut.text);
            }
        }
        if (isZhVi) {
            var qt = CoreEnv.tryQtTranslate(rawText, "vp", {
                chapter_name: source === "tableOfContent",
                first_line_chapter_name: source === "tableOfContent",
                first_capitalize: true
            });
            if (qt) return Response.success(qt);
        } else if (typeof DrvBaidu !== "undefined" && DrvBaidu && typeof DrvBaidu.translate === "function") {
            var bd = DrvBaidu.translate(rawText, from, to);
            if (bd && bd.text) return Response.success(bd.text);
        }
        return null;
    }

    function execute(text, from, to, source, model, style) {
        if (text === null || text === undefined) return Response.success("");
        var rawText = String(text);
        if (!rawText.trim()) return Response.success(rawText);

        var srcLang = String(from || "auto").trim() || "auto";
        var dstLang = String(to || "vi").trim() || "vi";
        var sourceType = String(source || "").trim();
        var styleId = CoreStyles.normalize(style);
        var resolved = CoreCfg.resolveModel(model);
        if (!resolved.known) {
            CoreEnv.log("[Muse Trans Pro] Model ID lạ '" + resolved.raw + "', chuyển về default_engine (" + resolved.engine + ").");
        }

        var bookInfo = CoreEnv.getBookInfo();
        var bookId = bookInfo && bookInfo.id ? String(bookInfo.id) : "";
        var isMeta = sourceType === "tableOfContent" || sourceType === "detail" || sourceType === "discovery";

        // 1. 3-tier word lookup (traTu)
        if (shouldTraTu(rawText.trim(), srcLang, dstLang, sourceType)) {
            return Response.success(traTu(rawText.trim(), bookId));
        }

        // 2. Special vBook vi-convert handling
        if (srcLang === CoreLang.CONVERT_LANG) {
            if (CoreLang.hasHan(rawText)) {
                srcLang = "zh";
            } else {
                if (isMeta) return Response.success(rawText);
                srcLang = "vi";
                styleId = "bien-tap";
            }
        }

        var ctx = CoreEnv.newCtx();
        var busIdx = null;
        var customInstr = "";
        if (bookId) {
            busIdx = CoreMemory.loadBus(bookId, false, CoreLang.writesHan(dstLang));
            customInstr = String(CoreCfg.cfg(CoreCfg.bookNoteKey(bookId), "")).trim();
            var prof = CoreMemory.readBookProfile(bookId);
            if (prof && prof.book_prompt) {
                customInstr = customInstr ? (customInstr + "\n" + prof.book_prompt) : prof.book_prompt;
            }
        }

        // 3. Metadata fast path (0-cost Dau / QT)
        if (isMeta) {
            var metaOut = translateMetadata(rawText, srcLang, dstLang, sourceType, ctx);
            if (metaOut) return metaOut;
        }

        // 4. Direct Dau Offline path (RAW text ONLY — zero strip, zero filter, zero CRLF normalize!)
        if (resolved.engine === "dau") {
            if (!CoreLang.isZhToVi(srcLang, dstLang) && srcLang !== "vi") {
                return Response.error("Đậu Offline chỉ hỗ trợ dịch Trung → Việt. Hãy chuyển sang Muse Trans Pro cho ngôn ngữ này.");
            }
            var dRes = DrvDau.translate(rawText, { bookId: bookId, profile: resolved.profile }, ctx);
            if (!dRes.ok) return Response.error(dRes.error);
            DrvDau.migrateLegacyOnce();
            if (Array.isArray(dRes.segments) && dRes.segments.length > 0) {
                return Response.success({ text: dRes.text, segments: dRes.segments });
            }
            return Response.success(dRes.text);
        }

        // 5. Primary Engine: Muse Trans Pro (2-phase warm-up + fast 0-tool)
        CorePrompts.ensureInitialized();
        var prepared = prepareLlmText(rawText);
        var engineName = DrvMuse.name;
        var useMem = CoreCfg.cfgBool("llm_use_memory", true);
        var mainRes = DrvLlm.translate(DrvMuse, prepared, {
            from: srcLang,
            to: dstLang,
            source: sourceType || "chapterContent",
            style: styleId,
            bookId: bookId,
            customInstruction: customInstr,
            useMemory: useMem,
            busIdx: busIdx
        }, ctx);

        // 6. Strict error classification matrix (NEVER silent fallback on auth/transport!)
        if (!mainRes || !mainRes.ok) {
            var kind = mainRes ? mainRes.kind : "transport";
            var errMsg = mainRes ? mainRes.error : (engineName + " lỗi không xác định.");
            if (kind === "quota" && CoreCfg.cfgBool("fallback_on_quota", true) && CoreLang.isZhToVi(srcLang, dstLang)) {
                var fbQ = runFallbackDau(rawText, bookId, engineName, "Muse đang bận/giới hạn lượt", ctx);
                if (fbQ) return Response.success(fbQ.segments.length ? fbQ : fbQ.text);
            }
            return Response.error(errMsg);
        }

        var finalText = mainRes.text;
        var isZhVi = CoreLang.isZhToVi(srcLang, dstLang);
        var activeKeepKey = mainRes.keepKey || "";

        // 7. Refusal check BEFORE repair & memory learning -> delete poisoned side chat -> rescue -> Dau fallback
        if (isZhVi && CoreLang.isLlmRefusal(finalText, prepared, dstLang)) {
            var rescued = DrvLlm.rescueRefusal(DrvMuse, prepared, {
                from: srcLang,
                to: dstLang,
                style: styleId,
                bookId: bookId,
                customInstruction: customInstr,
                useMemory: useMem,
                busIdx: busIdx,
                keepKey: activeKeepKey
            }, ctx);
            if (rescued && rescued.ok && rescued.text) {
                finalText = rescued.text;
            } else {
                if (CoreCfg.cfgBool("fallback_on_refusal", true)) {
                    var fbR = runFallbackDau(rawText, bookId, engineName, "bị từ chối", ctx);
                    if (fbR) return Response.success(fbR.segments.length ? fbR : fbR.text);
                }
                return Response.error(engineName + " từ chối dịch chương này (đã xóa side chat nhiễm). Bật app Đậu translate để tự cứu.");
            }
        }

        // 8. Gray-zone length yardstick via Dau (detect silent cuts/blocks)
        var hanCount = CoreLang.countHan(prepared);
        if (isZhVi && hanCount >= 180 && finalText.length < hanCount * 1.1 && !DrvDau.isLikelyDown() &&
            CoreCfg.cfgBool("fallback_on_refusal", true) && CoreEnv.may(ctx, "fallback_dau", 6000)) {
            var yard = DrvDau.translate(rawText, { bookId: bookId }, ctx);
            if (yard && yard.ok && finalText.length < yard.text.length * 0.35) {
                if (activeKeepKey) {
                    if (CoreCfg.cfgBool("muse_delete_on_refusal", true) && CoreEnv.remainingMs(ctx) >= 10000) {
                        DrvMuse.purgePoisonedChat(activeKeepKey, { lockWaitMs: 6000, timeoutMs: 10000 });
                    } else {
                        DrvMuse.clearLocalChat(activeKeepKey);
                    }
                }
                CoreEnv.recordFallback(bookId, { engine: engineName, reason: "ngắn bất thường (cắt/chặn)", sample: rawText });
                var mk = makeMarker("cắt/chặn", engineName);
                var yOut = yard.text + mk;
                return Response.success(yard.segments.length ? { text: yOut, segments: yard.segments } : yOut);
            }
        }

        // 9. Truncation tail-only retry
        if (isZhVi && CoreLang.isTruncated(finalText, prepared) && CoreEnv.may(ctx, "tail_retry", 15000)) {
            var srcLines = prepared.split("\n");
            var doneLines = CoreLang.nonEmptyLines(finalText);
            var tailSrc = srcLines.slice(Math.min(doneLines, Math.max(0, srcLines.length - 1))).join("\n").trim();
            if (tailSrc.length >= 20) {
                var tailRes = DrvLlm.translate(DrvMuse, tailSrc, {
                    from: srcLang, to: dstLang, source: "chapterContent",
                    style: styleId, bookId: bookId, customInstruction: customInstr,
                    useMemory: useMem, busIdx: busIdx,
                    skipRotation: true, skipCountIncrement: true
                }, ctx);
                if (tailRes && tailRes.ok && tailRes.text && !CoreLang.isLlmRefusal(tailRes.text, tailSrc, dstLang)) {
                    finalText = finalText + "\n" + tailRes.text;
                }
            }
        }

        // 10. Untranslated retry without memory (once)
        if (CoreLang.isUntranslated(finalText, prepared, srcLang, dstLang) && CoreEnv.may(ctx, "untrans_retry", 20000)) {
            var retryRes = DrvLlm.translate(DrvMuse, prepared, {
                from: srcLang, to: dstLang, source: sourceType || "chapterContent",
                style: styleId, bookId: bookId,
                customInstruction: (customInstr ? customInstr + "\n" : "") + "BẮT BUỘC dịch toàn bộ sang " + CoreLang.languageName(dstLang) + ", không chép lại nguyên văn.",
                useMemory: false, busIdx: null, ephemeral: true,
                skipRotation: true, skipCountIncrement: true
            }, ctx);
            if (retryRes && retryRes.ok && retryRes.text) {
                finalText = retryRes.text;
            }
            if (CoreLang.isUntranslated(finalText, prepared, srcLang, dstLang)) {
                return Response.error(engineName + " trả về bản dịch vẫn giống nguyên văn.");
            }
        }

        // 11. Remaining Han repair: Dau contextual sentence+segments (0 cost) -> Muse LLM -> Surgical QT
        if (isZhVi && !CoreLang.writesHan(dstLang) && CoreLang.hasHan(finalText) && CoreCfg.cfgBool("llm_retry_chinese", true)) {
            finalText = DrvDau.repairHan(finalText, rawText, ctx);
            if (CoreLang.hasHan(finalText)) {
                finalText = DrvLlm.repairHanWithDriver(DrvMuse, finalText, dstLang, mainRes.memoryPrompt || "", ctx);
            }
            if (CoreLang.hasHan(finalText)) {
                finalText = CoreLang.surgicalQtRepair(finalText, dstLang);
            }
        }

        // 12. Layer-2 final polish + deterministic QA metrics
        finalText = CoreLang.postCleanTranslation(finalText);
        var qa = CoreLang.qaMetrics(prepared, finalText);
        if (CoreCfg.cfgBool("llm_qa_log", true)) {
            CoreEnv.log("[Muse Trans Pro] QA han=" + qa.hanChars + " hanLines=" + qa.hanLines +
                " lines=" + qa.draftLines + "/" + qa.sourceLines + " ratio=" + qa.lineRatio +
                " convertHits=" + qa.convertHits);
        }

        // 12b. Strict Han gate: never silently deliver a chapter still containing Han.
        if (isZhVi && !CoreLang.writesHan(dstLang) && qa.hanChars > 0 &&
            CoreCfg.cfgBool("llm_strict_han", true)) {
            var fbHan = runFallbackDau(rawText, bookId, engineName, "còn chữ Hán sau repair", ctx);
            if (fbHan && !CoreLang.hasHan(fbHan.text)) {
                return Response.success(fbHan.segments.length ? fbHan : fbHan.text);
            }
            return Response.error(engineName + " chưa vá sạch chữ Hán sau Đậu → Muse → QT (còn " +
                qa.hanChars + " ký tự trên " + qa.hanLines + " dòng). Hãy tải lại chương hoặc tắt cổng QA nghiêm trong cài đặt.");
        }

        // 13. Heuristic-gated auto-memory learning
        if (sourceType === "chapterContent" && bookId && useMem && !CoreLang.hasHan(finalText) &&
            CoreCfg.cfgBool("llm_auto_memory", false) &&
            CoreMemory.shouldLearnMemory(bookId, prepared, busIdx)) {
            DrvLlm.learnMemory(DrvMuse, bookId, prepared, finalText, srcLang, dstLang, mainRes.memoryPrompt || "", ctx);
        }

        // 14. Optional 1/10 shadow sampling to feed Dau /tra & /ten
        if (sourceType === "chapterContent" && isZhVi && !CoreLang.hasHan(finalText)) {
            maybeShadowSample(rawText, bookId, ctx);
        }

        return Response.success(finalText);
    }

    return {
        prepareLlmText: prepareLlmText,
        shouldTraTu: shouldTraTu,
        traTu: traTu,
        execute: execute
    };
})();
