// Allin1_Trans: Linear non-recursive translation pipeline & router.
// Enforces error classification matrix, time budget, offset-safe Dau path,
// contextual Han repair (Dau -> LLM -> Surgical QT), 3-tier traTu, and shadow sampling.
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

    // 3-tier traTu: (1) Dau /tra (1.5s) -> (2) CoreMemory reverse index -> (3) clear hint.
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
        var ck = "a1_shadow_cnt:" + bookId;
        var cnt = (parseInt(CoreEnv.privGet(ck) || "0", 10) || 0) + 1;
        CoreEnv.privSet(ck, String(cnt));
        if (cnt < 10) return;
        CoreEnv.privSet(ck, "0");
        if (CoreEnv.remainingMs(ctx) < 12000) return;
        try {
            DrvDau.translate(rawText.substring(0, 1500), { bookId: bookId, locRac: true }, ctx);
        } catch (e) {}
    }

    function translateMetadata(rawText, from, to, source, resolved, style, customInstr, busIdx, ctx) {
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
        if (isZhVi && mode !== "llm") {
            var qt = CoreEnv.tryQtTranslate(rawText, "vp", {
                chapter_name: source === "tableOfContent",
                first_line_chapter_name: source === "tableOfContent",
                first_capitalize: true
            });
            if (qt && !CoreLang.hasHan(qt)) return Response.success(qt);
            if (qt && mode !== "llm") return Response.success(qt);
        }
        if (mode === "llm" && resolved.engine === "bridge") {
            var bRes = DrvBridge.translate(prepareLlmText(rawText), {
                from: from, to: to, source: source, profile: resolved.profile,
                style: style, customInstruction: customInstr, busIdx: busIdx
            }, ctx);
            if (bRes && bRes.ok) return Response.success(bRes.text);
        }
        if (!isZhVi) {
            var bd = DrvBaidu.translate(rawText, from, to);
            if (bd && bd.text) return Response.success(bd.text);
        }
        // Fallback QT for zh->vi
        if (isZhVi) {
            var qtFb = CoreEnv.tryQtTranslate(rawText, "vp", {
                chapter_name: source === "tableOfContent",
                first_line_chapter_name: source === "tableOfContent",
                first_capitalize: true
            });
            if (qtFb) return Response.success(qtFb);
        }
        return null; // Caller may fall back to selected engine if non-zh->vi
    }

    function execute(text, from, to, source, model, style) {
        if (text === null || text === undefined) return Response.success("");
        var rawText = String(text);
        if (!rawText.trim()) return Response.success(rawText);

        var srcLang = String(from || "auto").trim() || "auto";
        var dstLang = String(to || "vi").trim() || "vi";
        var sourceType = String(source || "").trim();
        var styleId = String(style || "huyen-huyen").trim() || "huyen-huyen";
        var resolved = CoreCfg.resolveModel(model);
        if (!resolved.known) {
            CoreEnv.log("[Allin1_Trans] Model ID lạ '" + resolved.raw + "', chuyển về default_engine (" + resolved.engine + ").");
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
            if (prof && prof.book_prompt && resolved.engine !== "bridge" && CoreCfg.cfgBool("use_book_profile", true)) {
                customInstr = customInstr ? (customInstr + "\n" + prof.book_prompt) : prof.book_prompt;
            }
        }

        // 3. Metadata 3-tier fast path
        if (isMeta) {
            var metaOut = translateMetadata(rawText, srcLang, dstLang, sourceType, resolved, styleId, customInstr, busIdx, ctx);
            if (metaOut) return metaOut;
        }

        // 4. Direct Dau Offline path (RAW text ONLY — zero strip, zero filter, zero CRLF normalize!)
        if (resolved.engine === "dau") {
            if (!CoreLang.isZhToVi(srcLang, dstLang) && srcLang !== "vi") {
                return Response.error("Đậu Offline chỉ hỗ trợ dịch Trung → Việt. Hãy chuyển sang Bridge / Muse / Meta AI cho ngôn ngữ này.");
            }
            var dRes = DrvDau.translate(rawText, { bookId: bookId, profile: resolved.profile }, ctx);
            if (!dRes.ok) return Response.error(dRes.error);
            DrvDau.migrateLegacyOnce();
            if (Array.isArray(dRes.segments) && dRes.segments.length > 0) {
                return Response.success({ text: dRes.text, segments: dRes.segments });
            }
            return Response.success(dRes.text);
        }

        // 5. LLM engines (Bridge / Muse / Meta)
        if (resolved.engine === "muse" || resolved.engine === "meta") {
            CorePrompts.ensureInitialized();
        }
        var prepared = prepareLlmText(rawText);
        var mainRes = null;
        var engineName = resolved.engine === "bridge" ? "Bridge" : (resolved.engine === "muse" ? "Muse" : "Meta AI");
        var llmDrv = resolved.engine === "muse" ? DrvMuse : (resolved.engine === "meta" ? DrvMeta : null);

        if (resolved.engine === "bridge") {
            mainRes = DrvBridge.translate(prepared, {
                from: srcLang,
                to: dstLang,
                source: sourceType || "chapterContent",
                profile: resolved.profile,
                style: styleId,
                bookInfo: bookInfo,
                busIdx: busIdx,
                customInstruction: customInstr,
                rawForPrefetch: rawText,
                prepareFn: prepareLlmText
            }, ctx);
        } else {
            mainRes = DrvLlm.translate(llmDrv, prepared, {
                from: srcLang,
                to: dstLang,
                source: sourceType || "chapterContent",
                style: styleId,
                bookId: bookId,
                customInstruction: customInstr,
                useMemory: CoreCfg.cfgBool("llm_use_memory", true),
                busIdx: busIdx
            }, ctx);
        }

        // 7. Strict error classification matrix (B5: NEVER fallback on auth or transport!)
        if (!mainRes || !mainRes.ok) {
            var kind = mainRes ? mainRes.kind : "transport";
            var errMsg = mainRes ? mainRes.error : (engineName + " lỗi không xác định.");
            if (kind === "quota" && CoreCfg.cfgBool("fallback_on_quota", false) && CoreLang.isZhToVi(srcLang, dstLang)) {
                var fbQ = runFallbackDau(rawText, bookId, engineName, "giới hạn quota/429", ctx);
                if (fbQ) return Response.success(fbQ.segments.length ? fbQ : fbQ.text);
            }
            if (resolved.engine === "bridge" && CoreCfg.cfgBool("fallback_qt_on_error", false) && CoreLang.isZhToVi(srcLang, dstLang)) {
                var qtErr = CoreEnv.tryQtTranslate(prepared, "vp", { first_capitalize: true });
                if (qtErr) return Response.success(qtErr);
            }
            return Response.error(errMsg);
        }

        var finalText = mainRes.text;
        var isZhVi = CoreLang.isZhToVi(srcLang, dstLang);
        var activeKeepKey = mainRes.keepKey || "";

        // 8. Refusal check BEFORE repair and BEFORE memory learning!
        if (isZhVi && CoreLang.isLlmRefusal(finalText, prepared, dstLang)) {
            var rescued = (llmDrv && typeof DrvLlm.rescueRefusal === "function")
                ? DrvLlm.rescueRefusal(llmDrv, prepared, {
                    from: srcLang,
                    to: dstLang,
                    style: styleId,
                    bookId: bookId,
                    customInstruction: customInstr,
                    useMemory: CoreCfg.cfgBool("llm_use_memory", true),
                    busIdx: busIdx,
                    keepKey: activeKeepKey
                }, ctx)
                : null;
            if (rescued && rescued.ok && rescued.text) {
                finalText = rescued.text;
            } else {
                if (CoreCfg.cfgBool("fallback_on_refusal", true)) {
                    var fbR = runFallbackDau(rawText, bookId, engineName, "bị từ chối", ctx);
                    if (fbR) return Response.success(fbR.segments.length ? fbR : fbR.text);
                }
                return Response.error(engineName + " từ chối dịch chương này (kiểm duyệt). Bật app Đậu translate để tự cứu.");
            }
        }

        // 9. Gray-zone length yardstick via Dau (if suspiciously short)
        var hanCount = CoreLang.countHan(prepared);
        if (isZhVi && hanCount >= 180 && finalText.length < hanCount * 1.1 && !DrvDau.isLikelyDown() &&
            CoreCfg.cfgBool("fallback_on_refusal", true) && CoreEnv.may(ctx, "fallback_dau", 6000)) {
            var yard = DrvDau.translate(rawText, { bookId: bookId }, ctx);
            if (yard && yard.ok && finalText.length < yard.text.length * 0.35) {
                if (llmDrv && activeKeepKey) {
                    if (llmDrv.id === "muse") {
                        if (CoreCfg.cfgBool("muse_delete_on_refusal", true) && CoreEnv.remainingMs(ctx) >= 10000) {
                            DrvMuse.purgePoisonedChat(activeKeepKey, { lockWaitMs: 6000, timeoutMs: 10000 });
                        } else {
                            DrvMuse.clearLocalChat(activeKeepKey);
                        }
                    } else if (llmDrv.purgePoisonedChat) {
                        llmDrv.purgePoisonedChat(activeKeepKey);
                    }
                }
                CoreEnv.recordFallback(bookId, { engine: engineName, reason: "ngắn bất thường (cắt/chặn)", sample: rawText });
                var mk = makeMarker("cắt/chặn", engineName);
                var yOut = yard.text + mk;
                return Response.success(yard.segments.length ? { text: yOut, segments: yard.segments } : yOut);
            }
        }

        // 10. Truncation tail-only retry (Muse/Meta)
        if (llmDrv && isZhVi && CoreLang.isTruncated(finalText, prepared) && CoreEnv.may(ctx, "tail_retry", 15000)) {
            var srcLines = prepared.split("\n");
            var doneLines = CoreLang.nonEmptyLines(finalText);
            var tailSrc = srcLines.slice(Math.min(doneLines, Math.max(0, srcLines.length - 1))).join("\n").trim();
            if (tailSrc.length >= 20) {
                var tailRes = DrvLlm.translate(llmDrv, tailSrc, {
                    from: srcLang, to: dstLang, source: "chapterContent",
                    style: styleId, bookId: bookId, customInstruction: customInstr,
                    useMemory: CoreCfg.cfgBool("llm_use_memory", true), busIdx: busIdx,
                    skipRotation: true, skipCountIncrement: true
                }, ctx);
                if (tailRes && tailRes.ok && tailRes.text && !CoreLang.isLlmRefusal(tailRes.text, tailSrc, dstLang)) {
                    finalText = finalText + "\n" + tailRes.text;
                }
            }
        }

        // 11. Untranslated retry without memory (once)
        if (llmDrv && CoreLang.isUntranslated(finalText, prepared, srcLang, dstLang) && CoreEnv.may(ctx, "untrans_retry", 20000)) {
            var retryRes = DrvLlm.translate(llmDrv, prepared, {
                from: srcLang, to: dstLang, source: sourceType || "chapterContent",
                style: styleId, bookId: bookId,
                customInstruction: (customInstr ? customInstr + "\n" : "") + "BẮT BUỘC dịch toàn bộ sang " + CoreLang.languageName(dstLang) + ", không chép lại nguyên văn.",
                useMemory: false, busIdx: null,
                ephemeral: true, skipRotation: true, skipCountIncrement: true
            }, ctx);
            if (retryRes && retryRes.ok && retryRes.text) {
                finalText = retryRes.text;
            }
            if (CoreLang.isUntranslated(finalText, prepared, srcLang, dstLang)) {
                return Response.error(engineName + " trả về bản dịch vẫn giống nguyên văn.");
            }
        }

        // 12. Remaining Han repair: Dau contextual sentence+segments (0 cost) -> LLM (optional) -> Surgical QT
        if (isZhVi && !CoreLang.writesHan(dstLang) && CoreLang.hasHan(finalText) && CoreCfg.cfgBool("llm_retry_chinese", true)) {
            finalText = DrvDau.repairHan(finalText, rawText, ctx);
            if (llmDrv && CoreLang.hasHan(finalText)) {
                finalText = DrvLlm.repairHanWithDriver(llmDrv, finalText, dstLang, mainRes.memoryPrompt || "", ctx);
            }
            if (CoreLang.hasHan(finalText)) {
                finalText = CoreLang.surgicalQtRepair(finalText, dstLang);
            }
        }

        // 12b. Layer-2 polish + deterministic QA metrics + optional strict Han gate
        if (llmDrv) {
            finalText = CoreLang.postCleanTranslation(finalText);
            var qa = CoreLang.qaMetrics(prepared, finalText);
            if (CoreCfg.cfgBool("llm_qa_log", true)) {
                CoreEnv.log("[Allin1_Trans] QA han=" + qa.hanChars + " hanLines=" + qa.hanLines +
                    " lines=" + qa.draftLines + "/" + qa.sourceLines + " ratio=" + qa.lineRatio +
                    " convertHits=" + qa.convertHits);
            }
            if (isZhVi && !CoreLang.writesHan(dstLang) && qa.hanChars > 0 && CoreCfg.cfgBool("llm_strict_han", true)) {
                var fbHan = runFallbackDau(rawText, bookId, engineName, "còn chữ Hán sau repair", ctx);
                if (fbHan && !CoreLang.hasHan(fbHan.text)) {
                    return Response.success(fbHan.segments.length ? fbHan : fbHan.text);
                }
                return Response.error(engineName + " chưa vá sạch chữ Hán sau Đậu → LLM → QT (còn " +
                    qa.hanChars + " ký tự trên " + qa.hanLines + " dòng). Tải lại chương hoặc tắt cổng QA nghiêm trong cài đặt.");
            }
        }

        // 13. Heuristic-gated auto-memory learning (Muse/Meta only)
        if (llmDrv && sourceType === "chapterContent" && bookId && !CoreLang.hasHan(finalText) &&
            CoreCfg.cfgBool("llm_use_memory", true) && CoreCfg.cfgBool("llm_auto_memory", false) &&
            CoreMemory.shouldLearnMemory(bookId, prepared, busIdx)) {
            DrvLlm.learnMemory(llmDrv, bookId, prepared, finalText, srcLang, dstLang, mainRes.memoryPrompt || "", ctx);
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
