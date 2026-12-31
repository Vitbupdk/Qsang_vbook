load('helper.js');

function execute(text, from, to, source, model, style) {
    if (text === null || text === undefined) {
        return Response.success("");
    }
    var rawText = String(text);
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
    var bookGlossary = [];
    var prefetchItems = [];
    if (sourceType === "chapterContent" || sourceType === "") {
        if (sendDict) {
            bookGlossary = extractMatchedBookGlossary(rawText, 120);
        }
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

    var outcome = fetchBridge("/translate", {
        method: "POST",
        timeout: timeoutMs,
        probePrimaryBeforeHeavy: true,
        payloadBuilder: function (ep) {
            var payload = {
                text: rawText,
                from: srcLang,
                to: dstLang,
                source: sourceType || "chapterContent",
                model: modelId,
                style: styleId,
                book: bookInfo ? {
                    id: bookInfo.id,
                    title: bookInfo.title,
                    author: bookInfo.author
                } : {},
                book_glossary: bookGlossary,
                use_book_profile: useBookProfile,
                custom_instruction: customInstruction,
                bypass_cache: bypassCache
            };
            if (prefetchItems.length > 0) {
                payload.prefetch_items = prefetchItems;
            }
            if (ep && ep.role === "local" && localBookPrompt) {
                payload.book_profile_prompt = localBookPrompt;
            }
            return JSON.stringify(payload);
        }
    });

    if (!outcome || !outcome.ok) {
        if (fallbackQt && isChineseToVietnamese(srcLang, dstLang)) {
            var fbText = tryQtTranslate(rawText, sourceType);
            if (fbText) {
                return Response.success(fbText);
            }
        }
        return Response.error(mapMultiFetchError(outcome));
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
        return Response.error("Bridge (" + outcome.endpoint.label + ") trả JSON không hợp lệ.");
    }
    if (data.ok === true && typeof data.text === "string" && data.text.length > 0) {
        return Response.success(data.text);
    }
    if (data.error && data.error.message) {
        return Response.error("[Bridge " + (data.error.code || "ERROR") + "] " + data.error.message);
    }
    return Response.error("Bridge (" + outcome.endpoint.label + ") trả bản dịch rỗng hoặc sai định dạng.");
}
