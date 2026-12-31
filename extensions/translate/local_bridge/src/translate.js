load('helper.js');

function _isTimeoutLikeOutcome(outcome) {
    if (!outcome || outcome.ok) return false;
    var status = outcome.res && outcome.res.status ? Number(outcome.res.status) : 0;
    if (status === 408 || status === 504) return true;
    var err = String(outcome.error || "").toLowerCase();
    return err.indexOf("timeout") !== -1 || err.indexOf("timed out") !== -1 || err.indexOf("socket") !== -1;
}

function _callBridgeTranslateOnce(chunkText, ctx, allowPrefetch) {
    var outcome = fetchBridge("/translate", {
        method: "POST",
        timeout: ctx.timeoutMs,
        probePrimaryBeforeHeavy: true,
        payloadBuilder: function (ep) {
            var payload = {
                text: chunkText,
                from: ctx.srcLang,
                to: ctx.dstLang,
                source: ctx.sourceType || "chapterContent",
                model: ctx.modelId,
                style: ctx.styleId,
                book: ctx.bookInfo ? {
                    id: ctx.bookInfo.id,
                    title: ctx.bookInfo.title,
                    author: ctx.bookInfo.author
                } : {},
                book_glossary: ctx.sendDict ? extractMatchedBookGlossary(chunkText, 120) : [],
                use_book_profile: ctx.useBookProfile,
                custom_instruction: ctx.customInstruction,
                bypass_cache: ctx.bypassCache
            };
            if (allowPrefetch && ctx.prefetchItems.length > 0) {
                payload.prefetch_items = ctx.prefetchItems;
            }
            if (ep && ep.role === "local" && ctx.localBookPrompt) {
                payload.book_profile_prompt = ctx.localBookPrompt;
            }
            return JSON.stringify(payload);
        }
    });

    if (!outcome || !outcome.ok) {
        return { ok: false, outcome: outcome, text: "", errorMsg: mapMultiFetchError(outcome) };
    }

    var res = outcome.res;
    var bodyText = "";
    try {
        bodyText = typeof res.text === "function" ? res.text() : "";
    } catch (e) {
        bodyText = "";
    }

    var data = safeJsonParse(bodyText);
    if (!data) {
        return { ok: false, outcome: outcome, text: "", errorMsg: "Bridge (" + outcome.endpoint.label + ") trả JSON không hợp lệ." };
    }
    if (data.ok === true && typeof data.text === "string" && data.text.length > 0) {
        return { ok: true, outcome: outcome, text: cleanBridgeOutput(data.text), errorMsg: "" };
    }
    if (data.error && data.error.message) {
        return { ok: false, outcome: outcome, text: "", errorMsg: "[Bridge " + (data.error.code || "ERROR") + "] " + data.error.message };
    }
    return { ok: false, outcome: outcome, text: "", errorMsg: "Bridge (" + outcome.endpoint.label + ") trả bản dịch rỗng hoặc sai định dạng." };
}

function _executeTranslate(text, from, to, source, model, style) {
    if (text === null || text === undefined) {
        return Response.success("");
    }
    var rawText = stripInvisibleChars(String(text));
    if (!rawText.trim()) {
        return Response.success(rawText);
    }

    var srcLang = String(from || "auto").trim() || "auto";
    var dstLang = String(to || "vi").trim() || "vi";
    var sourceType = String(source || "").trim();
    var modelId = String(model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
    var styleId = String(style || DEFAULT_STYLE).trim() || DEFAULT_STYLE;

    // Handle special vBook "vi-convert" source language
    if (srcLang === "vi-convert") {
        if (hasHanChars(rawText)) {
            srcLang = "zh";
        } else {
            var isMetaConvert = sourceType === "tableOfContent" || sourceType === "detail" || sourceType === "discovery";
            if (isMetaConvert) {
                var bridgeMetaFlag = (
                    (sourceType === "tableOfContent" && readBool("translate_toc_via_bridge", false)) ||
                    (sourceType === "detail" && readBool("translate_detail_via_bridge", false)) ||
                    (sourceType === "discovery" && readBool("translate_discovery_via_bridge", false))
                );
                if (!bridgeMetaFlag) {
                    return Response.success(rawText);
                }
            }
            srcLang = "vi";
            styleId = "bien-tap";
        }
    }

    // Fast offline Qt path for metadata when Bridge toggle is off
    var useBridgeForSource = true;
    if (sourceType === "tableOfContent") {
        useBridgeForSource = readBool("translate_toc_via_bridge", false);
    } else if (sourceType === "detail") {
        useBridgeForSource = readBool("translate_detail_via_bridge", false);
    } else if (sourceType === "discovery") {
        useBridgeForSource = readBool("translate_discovery_via_bridge", false);
    }

    if (!useBridgeForSource && isChineseToVietnamese(srcLang, dstLang)) {
        var qtText = tryQtTranslate(rawText, sourceType);
        if (qtText) {
            return Response.success(qtText);
        }
    }

    var timeoutMs = getTimeoutMs();
    var bypassCache = readBool("bypass_bridge_cache", false);
    var sendDict = readBool("send_vbook_dict", true);
    var useBookProfile = readBool("use_book_profile", true);
    var fallbackQt = readBool("fallback_qt_on_error", false);

    var bookInfo = safeGetBookInfo();
    var prefetchItems = [];
    if (sourceType === "chapterContent" || sourceType === "") {
        var prefetchCount = readInt("prefetch_chapters", DEFAULT_PREFETCH_CHAPTERS, 0, 5);
        if (prefetchCount > 0) {
            prefetchItems = collectPrefetchChapters(rawText, prefetchCount, sendDict);
        }
    }

    var customInstruction = "";
    var localBookPrompt = "";
    if (bookInfo && bookInfo.id) {
        customInstruction = String(readCfg(bookNoteKey(bookInfo.id), "")).trim();
        if (useBookProfile) {
            var localProf = readBookProfileFromLocalDb(bookInfo.id);
            if (localProf && localProf.book_prompt) {
                localBookPrompt = String(localProf.book_prompt).trim();
            }
        }
    }

    var ctx = {
        srcLang: srcLang,
        dstLang: dstLang,
        sourceType: sourceType,
        modelId: modelId,
        styleId: styleId,
        timeoutMs: timeoutMs,
        bypassCache: bypassCache,
        sendDict: sendDict,
        useBookProfile: useBookProfile,
        bookInfo: bookInfo,
        prefetchItems: prefetchItems,
        customInstruction: customInstruction,
        localBookPrompt: localBookPrompt
    };

    var firstTry = _callBridgeTranslateOnce(rawText, ctx, true);
    if (firstTry.ok) {
        var outText = firstTry.text;
        if (isChineseToVietnamese(srcLang, dstLang)) {
            outText = patchRemainingHanLines(outText);
        }
        return Response.success(outText);
    }

    // SplitChunk fallback for oversized chapter timeouts
    if ((sourceType === "chapterContent" || sourceType === "") && rawText.length > 8000 && _isTimeoutLikeOutcome(firstTry.outcome)) {
        var chunks = splitTextIntoChunks(rawText, 6000, 180, 800);
        if (chunks.length > 1) {
            var parts = [];
            var allOk = true;
            for (var c = 0; c < chunks.length; c++) {
                var partRes = _callBridgeTranslateOnce(chunks[c], ctx, false);
                if (!partRes.ok) {
                    allOk = false;
                    break;
                }
                parts.push(partRes.text);
            }
            if (allOk) {
                var joined = parts.join("\n");
                if (isChineseToVietnamese(srcLang, dstLang)) {
                    joined = patchRemainingHanLines(joined);
                }
                return Response.success(joined);
            }
        }
    }

    if (fallbackQt && isChineseToVietnamese(srcLang, dstLang)) {
        var fbText = tryQtTranslate(rawText, sourceType);
        if (fbText) {
            return Response.success(fbText);
        }
    }
    return Response.error(firstTry.errorMsg);
}

function execute(text, from, to, source, model, style) {
    try {
        return _executeTranslate(text, from, to, source, model, style);
    } catch (e) {
        if (isOutOfMemoryError(e)) {
            return Response.error("VBook thiếu bộ nhớ khi dịch chương này. Hãy giảm số chương tải trước (prefetch) hoặc mở lại chương.");
        }
        return Response.error(String(e && e.message ? e.message : e));
    }
}
