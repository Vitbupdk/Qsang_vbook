// Allin1_Trans: Local Bridge HTTP driver (:18765 dual-bridge failover, prefetch, profile/glossary).
// Single global symbol: DrvBridge. Strict ES5.
var DrvBridge = (function () {
    var PROBE_TIMEOUT_MS = 2500;
    var COOLDOWN_MS = 30000;
    var PRIV_DOWN = "a1_br_primary_down";
    var PRIV_ROLE = "a1_br_last_role";
    var PREFETCH_MAX_CHARS = 150000;
    var MAX_LEN = 40000;
    var MAX_LINES = 1000;

    function normUrl(raw, fallback) {
        var u = String(raw || fallback || "http://127.0.0.1:18765").trim();
        if (!u) u = fallback || "http://127.0.0.1:18765";
        if (u.indexOf("http://") !== 0 && u.indexOf("https://") !== 0) u = "http://" + u;
        while (u.length > 0 && u.charAt(u.length - 1) === "/") u = u.substring(0, u.length - 1);
        return u;
    }

    function headersFor(token) {
        var h = { "Content-Type": "application/json", "Accept": "application/json" };
        var t = String(token || "").trim();
        if (t) h["X-Bridge-Token"] = t;
        return h;
    }

    function getEndpoints() {
        var mode = String(CoreCfg.cfg("bridge_mode", "auto_failover")).trim().toLowerCase();
        var primary = {
            role: "primary",
            label: "Bridge chính",
            url: normUrl(CoreCfg.cfg("bridge_url", "http://127.0.0.1:18765")),
            token: CoreCfg.cfg("bridge_token", "")
        };
        var local = {
            role: "local",
            label: "Bridge dự phòng",
            url: normUrl(CoreCfg.cfg("local_bridge_url", "http://127.0.0.1:18765")),
            token: CoreCfg.cfg("local_bridge_token", "")
        };
        if (mode === "local") return [local];
        if (mode === "primary" || primary.url === local.url) return [primary];
        return [primary, local];
    }

    function inCooldown() {
        var v = parseInt(CoreEnv.privGet(PRIV_DOWN) || "0", 10);
        return !isNaN(v) && v > 0 && Date.now() < v;
    }

    function probeHealth(ep, timeoutMs) {
        var t0 = Date.now();
        var res = null;
        try {
            res = fetch(ep.url + "/health", {
                method: "GET",
                headers: headersFor(ep.token),
                timeout: timeoutMs || PROBE_TIMEOUT_MS
            });
        } catch (e) { res = null; }
        var elapsed = Date.now() - t0;
        if (!res || !res.ok) {
            return { ok: false, status: res ? res.status : 0, elapsedMs: elapsed, data: null, res: res };
        }
        var data = CoreEnv.safeJsonParse(typeof res.text === "function" ? res.text() : "");
        return { ok: !!(data && data.ok === true), status: res.status, elapsedMs: elapsed, data: data, res: res };
    }

    function request(path, opts) {
        var o = opts || {};
        var method = String(o.method || "GET").toUpperCase();
        var timeoutMs = typeof o.timeout === "number" ? o.timeout : 15000;
        var eps = getEndpoints();
        var errors = [];
        for (var i = 0; i < eps.length; i++) {
            var ep = eps[i];
            var hasNext = i + 1 < eps.length;
            if (hasNext && ep.role === "primary" && o.probePrimaryBeforeHeavy) {
                if (inCooldown()) {
                    errors.push({ endpoint: ep, res: null });
                    continue;
                }
                var pr = probeHealth(ep, PROBE_TIMEOUT_MS);
                if (!pr.ok && CoreEnv.isTransportStatus(pr.res)) {
                    CoreEnv.privSet(PRIV_DOWN, String(Date.now() + COOLDOWN_MS));
                    errors.push({ endpoint: ep, res: pr.res });
                    continue;
                }
            }
            var body = typeof o.payloadBuilder === "function" ? o.payloadBuilder(ep) : o.body;
            var fo = { method: method, headers: headersFor(ep.token), timeout: timeoutMs };
            if (body !== undefined && body !== null) fo.body = body;
            var res = null;
            try { res = fetch(ep.url + path, fo); } catch (e) { res = null; }
            if (res && res.ok) {
                CoreEnv.privSet(PRIV_ROLE, ep.role);
                if (ep.role === "primary") CoreEnv.privSet(PRIV_DOWN, "0");
                return { ok: true, res: res, endpoint: ep, fallbackUsed: i > 0, errors: errors };
            }
            errors.push({ endpoint: ep, res: res });
            if (hasNext && CoreEnv.isTransportStatus(res)) {
                if (ep.role === "primary") CoreEnv.privSet(PRIV_DOWN, String(Date.now() + COOLDOWN_MS));
                continue;
            }
            return { ok: false, res: res, endpoint: ep, fallbackUsed: i > 0, errors: errors };
        }
        var last = errors.length ? errors[errors.length - 1] : { endpoint: eps[0], res: null };
        return { ok: false, res: last.res, endpoint: last.endpoint, fallbackUsed: errors.length > 1, errors: errors };
    }

    function classifyError(outcome) {
        if (!outcome || !outcome.res) return { kind: "transport", message: "Không kết nối được Local Bridge." };
        var st = Number(outcome.res.status || 0);
        var txt = "";
        try { txt = typeof outcome.res.text === "function" ? outcome.res.text() : ""; } catch (e) {}
        var data = CoreEnv.safeJsonParse(txt);
        var msg = (data && data.error && data.error.message)
            ? ("[Bridge " + (data.error.code || st) + "] " + data.error.message)
            : ("Local Bridge trả HTTP " + st + (txt ? ": " + txt.substring(0, 160) : ""));
        if (st === 401 || st === 403) return { kind: "auth", message: msg };
        if (st === 429) return { kind: "quota", message: msg };
        if (CoreEnv.isTransportStatus(outcome.res)) return { kind: "transport", message: msg };
        return { kind: "server", message: msg };
    }

    function cleanOutput(text) {
        if (typeof CoreLang !== "undefined" && CoreLang && typeof CoreLang.postCleanTranslation === "function") {
            return CoreLang.postCleanTranslation(text);
        }
        var s = String(text || "").trim();
        s = s.replace(/^\x60{3}[a-zA-Z0-9_-]*\s*\r?\n?/, "").replace(/\r?\n?\x60{3}\s*$/, "");
        s = s.replace(/^<(input|result|output)>\s*/i, "").replace(/\s*<\/(input|result|output)>$/i, "");
        return s.trim();
    }

    function stripHtml(text) {
        return String(text || "")
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<\/p>/gi, "\n\n")
            .replace(/<[^>]+>/g, "")
            .replace(/&nbsp;/gi, " ")
            .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
            .replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    }

    function normNl(s) {
        return String(s || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    }

    function detectTransform(currentRaw, chapterContent, title) {
        var cur = normNl(currentRaw);
        var raw = normNl(chapterContent);
        var stripped = stripHtml(chapterContent);
        var tn = normNl(title);
        if (raw && cur === raw) return { matched: true, mode: "raw", sep: "\n\n" };
        if (stripped && cur === stripped) return { matched: true, mode: "strip_html", sep: "\n\n" };
        if (tn && raw) {
            var seps = ["\n\n", "\n"];
            for (var i = 0; i < seps.length; i++) {
                if (cur === normNl(tn + seps[i] + raw)) return { matched: true, mode: "title_prefix", sep: seps[i] };
                if (stripped && cur === normNl(tn + seps[i] + stripped)) return { matched: true, mode: "title_strip_html", sep: seps[i] };
            }
        }
        return { matched: false, mode: "raw", sep: "\n\n" };
    }

    function formatPrefetch(rawContent, title, mode, sep) {
        var body = (mode === "strip_html" || mode === "title_strip_html") ? stripHtml(rawContent) : String(rawContent || "");
        if (!body.trim()) return "";
        if ((mode === "title_prefix" || mode === "title_strip_html") && title) {
            if (body.trim().indexOf(title) === 0) return body;
            return title + (sep || "\n\n") + body;
        }
        return body;
    }

    // IMPORTANT (B3 fix): Detect match using RAW current text, then pass every prefetch item through prepareFn!
    function collectPrefetch(currentRaw, count, sendDict, busIdx, prepareFn) {
        var cap = Math.min(Math.max(parseInt(String(count || 0), 10) || 0, 0), 5);
        if (cap <= 0) return [];
        var items = [];
        try {
            if (typeof localBook === "undefined" || !localBook ||
                typeof localBook.getTableOfContent !== "function" ||
                typeof localBook.getChapterContent !== "function") return items;
            var toc = localBook.getTableOfContent();
            if (!Array.isArray(toc) || toc.length === 0) return items;
            var info = CoreEnv.getBookInfo();
            var center = (info && info.lastReadChapterIndex >= 0 && info.lastReadChapterIndex < toc.length)
                ? info.lastReadChapterIndex : 0;
            var probes = [center, center + 1, center - 1, center + 2, center - 2, 0];
            var seen = {};
            var matchedIdx = -1;
            var tf = { matched: false, mode: "raw", sep: "\n\n" };
            for (var p = 0; p < probes.length; p++) {
                var pi = probes[p];
                if (pi < 0 || pi >= toc.length || seen[pi]) continue;
                seen[pi] = 1;
                var pItem = toc[pi];
                if (!pItem) continue;
                var pObj = null;
                try { pObj = localBook.getChapterContent(pItem.position !== undefined ? pItem.position : pi); } catch (e1) {}
                if (!pObj) continue;
                var pContent = CoreCfg.extractTextMap(pObj.content !== undefined ? pObj.content : pObj);
                if (!pContent) continue;
                var d = detectTransform(currentRaw, pContent, CoreCfg.extractTextMap(pItem.title) || CoreCfg.extractTextMap(pItem.name));
                if (d.matched) { matchedIdx = pi; tf = d; break; }
            }
            if (matchedIdx < 0) {
                if (info && info.lastReadChapterIndex >= 0 && info.lastReadChapterIndex < toc.length) matchedIdx = info.lastReadChapterIndex;
                else return items;
            }
            var totalChars = 0;
            for (var step = 1; step <= cap; step++) {
                var ni = matchedIdx + step;
                if (ni < 0 || ni >= toc.length) break;
                var nItem = toc[ni];
                if (!nItem) continue;
                var nPos = nItem.position !== undefined ? nItem.position : ni;
                var nObj = null;
                try { nObj = localBook.getChapterContent(nPos); } catch (e2) {}
                if (!nObj) continue;
                var nRaw = CoreCfg.extractTextMap(nObj.content !== undefined ? nObj.content : nObj);
                if (!nRaw || nRaw.length < 20) continue;
                var formatted = formatPrefetch(nRaw, CoreCfg.extractTextMap(nItem.title) || CoreCfg.extractTextMap(nItem.name), tf.mode, tf.sep);
                // M7 fix: skip prefetch if next chapter exceeds plugin max_length / max_line (vBook would split it).
                if (!formatted || formatted.length < 20 || formatted.length > MAX_LEN) continue;
                if (formatted.split("\n").length > MAX_LINES) continue;
                var prepared = typeof prepareFn === "function" ? prepareFn(formatted) : formatted;
                if (!prepared || prepared.length < 20) continue;
                if (totalChars + prepared.length > PREFETCH_MAX_CHARS) break;
                items.push({
                    text: prepared,
                    source: "chapterContent",
                    position: nPos,
                    book_glossary: (sendDict && busIdx) ? CoreMemory.toBridgeGlossary(busIdx, prepared, 120) : []
                });
                totalChars += prepared.length;
            }
        } catch (e) { return []; }
        return items;
    }

    function callOnce(chunkText, opts, allowPrefetch) {
        var o = opts || {};
        var resolvedStyleInstr = "";
        try {
            if (typeof CorePrompts !== "undefined" && CorePrompts && typeof CorePrompts.getPrompt === "function") {
                resolvedStyleInstr = String(CorePrompts.getPrompt(o.style || "huyen-huyen") || "").trim();
            }
        } catch (eSt) {}
        var outcome = request("/translate", {
            method: "POST",
            timeout: o.timeoutMs,
            probePrimaryBeforeHeavy: true,
            payloadBuilder: function (ep) {
                var payload = {
                    text: chunkText,
                    from: o.from,
                    to: o.to,
                    source: o.source || "chapterContent",
                    model: o.profile || "auto",
                    style: o.style || "huyen-huyen",
                    book: o.bookInfo ? { id: o.bookInfo.id, title: o.bookInfo.title, author: o.bookInfo.author } : {},
                    book_glossary: (o.sendDict && o.busIdx) ? CoreMemory.toBridgeGlossary(o.busIdx, chunkText, 120) : [],
                    use_book_profile: o.useBookProfile,
                    custom_instruction: o.customInstruction || "",
                    bypass_cache: o.bypassCache === true
                };
                if (resolvedStyleInstr) {
                    payload.style_instruction = resolvedStyleInstr;
                }
                if (allowPrefetch && o.prefetchItems && o.prefetchItems.length > 0) {
                    payload.prefetch_items = o.prefetchItems;
                }
                if (ep && ep.role === "local" && o.localBookPrompt) {
                    payload.book_profile_prompt = o.localBookPrompt;
                }
                return JSON.stringify(payload);
            }
        });
        if (!outcome || !outcome.ok) {
            var ce = classifyError(outcome);
            return { ok: false, kind: ce.kind, error: ce.message, outcome: outcome };
        }
        var data = CoreEnv.safeJsonParse(typeof outcome.res.text === "function" ? outcome.res.text() : "");
        if (!data) return { ok: false, kind: "server", error: "Bridge trả JSON không hợp lệ.", outcome: outcome };
        if (data.ok === true && typeof data.text === "string" && data.text.length > 0) {
            return { ok: true, text: cleanOutput(data.text), outcome: outcome };
        }
        var errMsg = (data.error && data.error.message) ? ("[Bridge " + (data.error.code || "ERR") + "] " + data.error.message) : "Bridge trả bản dịch rỗng.";
        return { ok: false, kind: "server", error: errMsg, outcome: outcome };
    }

    function translate(text, opts, ctx) {
        var o = opts || {};
        var timeoutMs = Math.min(CoreCfg.cfgInt("request_timeout_ms", 180000, 10000, 300000), CoreEnv.remainingMs(ctx) || 180000);
        var bookInfo = o.bookInfo || CoreEnv.getBookInfo();
        var useProf = CoreCfg.cfgBool("use_book_profile", true);
        var sendDict = CoreCfg.cfgBool("send_vbook_dict", true);
        var bypass = CoreCfg.cfgBool("bypass_bridge_cache", false);
        var localPrompt = "";
        if (useProf && bookInfo && bookInfo.id) {
            var prof = CoreMemory.readBookProfile(bookInfo.id);
            if (prof && prof.book_prompt) localPrompt = prof.book_prompt;
        }
        var prefetchItems = [];
        if ((o.source === "chapterContent" || !o.source) && o.rawForPrefetch) {
            var pfCount = CoreCfg.cfgInt("prefetch_chapters", 3, 0, 5);
            if (pfCount > 0) {
                prefetchItems = collectPrefetch(o.rawForPrefetch, pfCount, sendDict, o.busIdx, o.prepareFn);
            }
        }
        var callOpts = {
            from: o.from,
            to: o.to,
            source: o.source,
            profile: o.profile || "auto",
            style: o.style || "huyen-huyen",
            timeoutMs: timeoutMs,
            bookInfo: bookInfo,
            busIdx: o.busIdx,
            sendDict: sendDict,
            useBookProfile: useProf,
            customInstruction: o.customInstruction || "",
            localBookPrompt: localPrompt,
            bypassCache: bypass,
            prefetchItems: prefetchItems
        };
        var first = callOnce(text, callOpts, true);
        if (first.ok) return { ok: true, text: first.text };

        // SplitChunk fallback on oversized chapter timeout
        if ((o.source === "chapterContent" || !o.source) && text.length > 8000 && first.kind === "transport" &&
            CoreEnv.may(ctx, "bridge_split", 15000)) {
            var chunks = CoreEnv.splitTextChunks(text, 6000, 180, 800);
            if (chunks.length > 1) {
                var outParts = [];
                for (var i = 0; i < chunks.length; i++) {
                    var part = callOnce(chunks[i], callOpts, false);
                    if (!part.ok) return first;
                    outParts.push(part.text);
                }
                return { ok: true, text: outParts.join("\n") };
            }
        }
        return first;
    }

    function refreshCaches() {
        var mOut = request("/models", { method: "GET", timeout: 2500 });
        if (mOut && mOut.ok && mOut.res) {
            var md = CoreEnv.safeJsonParse(mOut.res.text());
            if (md && md.ok && Array.isArray(md.models)) CoreCfg.writeCachedBridgeModels(md.models);
        }
        var sOut = request("/styles", { method: "GET", timeout: 2000 });
        if (sOut && sOut.ok && sOut.res) {
            var sd = CoreEnv.safeJsonParse(sOut.res.text());
            if (sd && sd.ok && Array.isArray(sd.styles)) CoreCfg.writeCachedBridgeStyles(sd.styles);
        }
    }

    function clearCooldown() {
        CoreEnv.privSet(PRIV_DOWN, "0");
    }

    return {
        PRIV_ROLE: PRIV_ROLE,
        getEndpoints: getEndpoints,
        probeHealth: probeHealth,
        request: request,
        classifyError: classifyError,
        translate: translate,
        refreshCaches: refreshCaches,
        clearCooldown: clearCooldown
    };
})();
