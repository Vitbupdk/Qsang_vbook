// Muse Trans Pro: Shared environment primitives (private storage, safe DB object-map,
// book/TOC reader, ownership-checked chat lock, cookie injector, budget guard, OOM, Log).
// Single global symbol: CoreEnv. Strict ES5.
var CoreEnv = (function () {
    function safeJsonParse(raw) {
        if (!raw || typeof raw !== "string") return null;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    }

    function log(msg) {
        var s = String(msg);
        try {
            if (typeof Log !== "undefined" && Log && typeof Log.log === "function") {
                Log.log(s);
                return;
            }
            if (typeof Console !== "undefined" && Console && typeof Console.log === "function") {
                Console.log(s);
                return;
            }
            if (typeof console !== "undefined" && console && typeof console.log === "function") {
                console.log(s);
            }
        } catch (e) {}
    }

    function privGet(key) {
        try {
            if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.getItem !== "function") {
                return "";
            }
            var v = localStorage.getItem(key);
            return v === null || v === undefined ? "" : String(v);
        } catch (e) {
            return "";
        }
    }

    function privSet(key, val) {
        try {
            if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.setItem !== "function") {
                return;
            }
            localStorage.setItem(key, String(val), true);
        } catch (e) {}
    }

    function privRemove(key) {
        try {
            if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.removeItem !== "function") {
                return;
            }
            localStorage.removeItem(key);
        } catch (e) {}
    }

    function cacheGet(key) {
        try {
            if (typeof cacheStorage === "undefined" || !cacheStorage || typeof cacheStorage.getItem !== "function") {
                return "";
            }
            var v = cacheStorage.getItem(key);
            return v === null || v === undefined ? "" : String(v);
        } catch (e) {
            return "";
        }
    }

    function cacheSet(key, val) {
        try {
            if (typeof cacheStorage === "undefined" || !cacheStorage || typeof cacheStorage.setItem !== "function") {
                return;
            }
            cacheStorage.setItem(key, String(val));
        } catch (e) {}
    }

    function cacheRemove(key) {
        try {
            if (typeof cacheStorage === "undefined" || !cacheStorage || typeof cacheStorage.removeItem !== "function") {
                return;
            }
            cacheStorage.removeItem(key);
        } catch (e) {}
    }

    // Safe localDatabase wrappers (always pass object map to upsertAll for vBook 1.4.5 compatibility).
    function dbList(scope, table, limit) {
        try {
            if (typeof localDatabase === "undefined" || !localDatabase) return [];
            var cap = typeof limit === "number" && limit > 0 ? limit : 5000;
            var rows = null;
            if (typeof localDatabase.list === "function") {
                if (typeof localDatabase.count === "function") {
                    var total = Number(localDatabase.count(scope || "", table)) || 0;
                    if (total === 0) return [];
                    if (total > cap) {
                        var half = Math.floor(cap / 2);
                        var first = localDatabase.list(scope || "", table, 0, half) || [];
                        var tail = localDatabase.list(scope || "", table, Math.max(0, total - half), half) || [];
                        return first.concat(tail);
                    }
                    rows = localDatabase.list(scope || "", table, 0, total);
                } else {
                    rows = localDatabase.list(scope || "", table);
                }
            } else if (typeof localDatabase.getAll === "function") {
                rows = localDatabase.getAll(scope || "", table);
            }
            return Array.isArray(rows) ? rows : [];
        } catch (e) {
            return [];
        }
    }

    function dbCount(scope, table) {
        try {
            if (typeof localDatabase === "undefined" || !localDatabase) return 0;
            if (typeof localDatabase.count === "function") {
                return Number(localDatabase.count(scope || "", table)) || 0;
            }
            return dbList(scope, table).length;
        } catch (e) {
            return 0;
        }
    }

    function dbGet(scope, table, key) {
        try {
            if (typeof localDatabase === "undefined" || !localDatabase || typeof localDatabase.get !== "function") {
                return "";
            }
            var v = localDatabase.get(scope || "", table, key);
            return v === null || v === undefined ? "" : String(v);
        } catch (e) {
            return "";
        }
    }

    function dbUpsertMap(scope, table, mapObj) {
        if (!mapObj || typeof mapObj !== "object") return 0;
        var clean = {};
        var count = 0;
        var keys = Object.keys(mapObj);
        for (var i = 0; i < keys.length; i++) {
            var k = String(keys[i] || "").trim();
            if (!k || mapObj[keys[i]] === undefined || mapObj[keys[i]] === null) continue;
            clean[k] = String(mapObj[keys[i]]);
            count++;
        }
        if (count === 0) return 0;
        try {
            if (typeof localDatabase === "undefined" || !localDatabase) return 0;
            if (typeof localDatabase.upsertAll === "function") {
                localDatabase.upsertAll(scope || "", table, clean);
                verBump(scope || "", table);
                return count;
            }
            if (typeof localDatabase.upsert === "function") {
                var ok = 0;
                var cKeys = Object.keys(clean);
                for (var j = 0; j < cKeys.length; j++) {
                    if (localDatabase.upsert(scope || "", table, cKeys[j], clean[cKeys[j]])) ok++;
                }
                if (ok > 0) verBump(scope || "", table);
                return ok;
            }
        } catch (e) {}
        return 0;
    }

    function dbClear(scope, table) {
        try {
            if (typeof localDatabase === "undefined" || !localDatabase || typeof localDatabase.clear !== "function") {
                return false;
            }
            var ok = !!localDatabase.clear(scope || "", table);
            if (ok) verBump(scope || "", table);
            return ok;
        } catch (e) {
            return false;
        }
    }

    function verKey(scope, table) {
        return "mtp_ver:" + table + ":" + (scope || "");
    }

    function verGet(scope, table) {
        return privGet(verKey(scope, table)) || "0";
    }

    function verBump(scope, table) {
        privSet(verKey(scope, table), String(Date.now()));
    }

    function extractTextMap(val) {
        return CoreCfg.extractTextMap(val);
    }

    function getBookInfo() {
        try {
            if (typeof localBook === "undefined" || !localBook || typeof localBook.getInfo !== "function") {
                return null;
            }
            var info = localBook.getInfo();
            if (!info || typeof info !== "object") return null;
            var title = extractTextMap(info.name) || extractTextMap(info.title);
            var author = extractTextMap(info.author);
            var description = extractTextMap(info.description);
            var rawId = info.id || info.bookId || info.url || info.link || title || "";
            var totalChapter = parseInt(String(info.totalChapter || 0), 10);
            if (isNaN(totalChapter)) totalChapter = 0;
            var lastRead = parseInt(String(info.lastReadChapterIndex !== undefined ? info.lastReadChapterIndex : -1), 10);
            if (isNaN(lastRead)) lastRead = -1;
            return {
                id: String(rawId || "").trim(),
                title: title,
                author: author,
                description: description,
                language: String(info.language || "").trim(),
                source: String(info.source || info.host || "").trim(),
                totalChapter: totalChapter,
                lastReadChapterIndex: lastRead
            };
        } catch (e) {
            return null;
        }
    }

    function collectTocTitles(maxTitles) {
        var limit = typeof maxTitles === "number" ? maxTitles : 40;
        var titles = [];
        try {
            if (typeof localBook === "undefined" || !localBook || typeof localBook.getTableOfContent !== "function") {
                return titles;
            }
            var toc = localBook.getTableOfContent();
            if (!Array.isArray(toc)) return titles;
            for (var i = 0; i < toc.length && titles.length < limit; i++) {
                var ch = toc[i];
                if (!ch) continue;
                var t = extractTextMap(ch.title) || extractTextMap(ch.name);
                if (t) titles.push(t);
            }
        } catch (e) {}
        return titles;
    }

    function collectChapters(mode, maxChapters, maxTotalChars) {
        var capCh = typeof maxChapters === "number" ? maxChapters : 5;
        var capChars = typeof maxTotalChars === "number" ? maxTotalChars : 18000;
        var samples = [];
        if (capCh <= 0 || capChars <= 0) return samples;
        try {
            if (typeof localBook === "undefined" || !localBook ||
                typeof localBook.getTableOfContent !== "function" ||
                typeof localBook.getChapterContent !== "function") {
                return samples;
            }
            var toc = localBook.getTableOfContent();
            if (!Array.isArray(toc) || toc.length === 0) return samples;
            var info = getBookInfo();
            var idxs = [];
            var seen = {};
            var push = function (i) {
                if (i >= 0 && i < toc.length && !seen[i]) { seen[i] = 1; idxs.push(i); }
            };
            var center = (info && info.lastReadChapterIndex >= 0) ? Math.min(info.lastReadChapterIndex, toc.length - 1) : 0;
            if (mode === "rolling") {
                push(center);
                for (var d = 1; d <= 30; d++) { push(center + d); push(center - d); }
            } else if (mode === "forward") {
                for (var f = center; f < toc.length && idxs.length < capCh + 20; f++) push(f);
            } else {
                for (var a = 0; a < capCh && a < toc.length; a++) push(a);
                push(center);
                for (var b = 1; b <= capCh; b++) { push(center - b); push(center + b); }
                for (var s = 0; s < Math.min(toc.length, 50); s++) push(s);
            }

            var total = 0;
            for (var c = 0; c < idxs.length && samples.length < capCh && total < capChars; c++) {
                var idx = idxs[c];
                var item = toc[idx];
                if (!item || String(item.id || "").indexOf("_section_") >= 0) continue;
                var pos = item.position !== undefined ? item.position : idx;
                var obj = null;
                try { obj = localBook.getChapterContent(pos); } catch (e1) { obj = null; }
                if (!obj) continue;
                var raw = extractTextMap(obj.content !== undefined ? obj.content : obj);
                if (!raw || raw.length < 20) continue;
                var remain = capChars - total;
                if (raw.length > remain) raw = raw.substring(0, remain);
                samples.push({
                    position: pos,
                    title: extractTextMap(item.title) || extractTextMap(item.name) || ("Chương " + (idx + 1)),
                    content: raw
                });
                total += raw.length;
            }
        } catch (e) {}
        return samples;
    }

    function syncQtNames(items) {
        if (!Array.isArray(items) || items.length === 0) return 0;
        try {
            if (typeof localBook === "undefined" || !localBook || typeof localBook.addQtName !== "function") {
                return 0;
            }
            var added = 0;
            var allowed = { person: 1, character: 1, place: 1, sect: 1, organization: 1, title: 1, item: 1 };
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                if (!it || !it.src || !it.dst) continue;
                var k = String(it.kind || "term").toLowerCase();
                if (!allowed[k]) continue;
                try {
                    localBook.addQtName(String(it.src).trim(), String(it.dst).trim());
                    added++;
                } catch (e1) {}
            }
            return added;
        } catch (e) {
            return 0;
        }
    }

    // Ownership-checked distributed lock, namespaced per engine (prevents Muse/Meta cross-blocking).
    var LOCK_LIMIT_MS = 90000;

    function lockKey(engine, chatKey) {
        return "mtp_busy_" + String(engine || "llm") + "_" + String(chatKey || "default");
    }

    function lockAcquire(engine, chatKey, maxWaitMs) {
        var key = lockKey(engine, chatKey);
        var waitMs = typeof maxWaitMs === "number" && maxWaitMs > 0 ? maxWaitMs : 120000;
        var started = Date.now();
        while (true) {
            var holder = privGet(key);
            var holderTs = holder ? parseInt(holder.split("_")[0], 10) : 0;
            if (!holder || isNaN(holderTs) || (Date.now() - holderTs > LOCK_LIMIT_MS)) {
                var nonce = String(Math.floor(Math.random() * 1e9)) + "_" + String(Math.floor(Math.random() * 1e9));
                var val = String(Date.now()) + "_" + nonce;
                privSet(key, val);
                try { sleep(120); } catch (eS1) {}
                var check = privGet(key);
                if (check && check.indexOf(nonce) >= 0) {
                    var lastRenew = Date.now();
                    return {
                        key: key,
                        nonce: nonce,
                        renew: function () {
                            var now = Date.now();
                            if (now - lastRenew < 5000) return;
                            lastRenew = now;
                            var cur = privGet(key);
                            if (cur && cur.indexOf(nonce) >= 0) {
                                privSet(key, String(now) + "_" + nonce);
                            }
                        },
                        release: function () {
                            var cur = privGet(key);
                            if (cur && cur.indexOf(nonce) >= 0) {
                                privRemove(key);
                            }
                        }
                    };
                }
            }
            if (Date.now() - started > waitMs) return null;
            try { sleep(400); } catch (eS2) {}
        }
    }

    // One-time cookie injection via fetch (stored in app cookie jar, never re-sent on every request).
    function injectCookieOnce(tag, targetUrl, cookieStr) {
        var clean = String(cookieStr || "").trim();
        if (!clean) return false;
        var h = CoreCfg.hashHex(clean);
        var markKey = "mtp_ck_hash_" + tag;
        if (privGet(markKey) === h) return false;
        try {
            fetch(targetUrl, {
                method: "GET",
                headers: { "Cookie": clean },
                timeout: 8000
            });
            privSet(markKey, h);
            return true;
        } catch (e) {
            return false;
        }
    }

    function isOutOfMemoryError(err) {
        var msg = err && err.message ? String(err.message) : String(err || "");
        return /OutOfMemoryError|Java heap space|Failed to allocate a \d+ byte allocation/i.test(msg);
    }

    // Linear budget context — prevents recursive fallback and runaway >30min chains.
    function newCtx(budgetMs) {
        var b = typeof budgetMs === "number" && budgetMs > 0 ? budgetMs : CoreCfg.cfgInt("time_budget_ms", 240000, 30000, 600000);
        return {
            t0: Date.now(),
            budget: b,
            used: {},
            stage: "main",
            fp: ""
        };
    }

    function remainingMs(ctx) {
        if (!ctx) return 120000;
        var r = ctx.budget - (Date.now() - ctx.t0);
        return r > 0 ? r : 0;
    }

    function may(ctx, stageKey, estMs) {
        if (!ctx) return true;
        if (ctx.used[stageKey]) return false;
        var need = typeof estMs === "number" && estMs > 0 ? estMs : 0;
        if (Date.now() - ctx.t0 + need > ctx.budget) return false;
        ctx.used[stageKey] = true;
        return true;
    }

    function recordFallback(bookId, info) {
        if (!bookId) return;
        var key = "mtp_fb:" + String(bookId);
        var arr = safeJsonParse(privGet(key));
        if (!Array.isArray(arr)) arr = [];
        arr.push({
            at: Date.now(),
            engine: String(info.engine || ""),
            reason: String(info.reason || ""),
            sample: String(info.sample || "").substring(0, 60)
        });
        if (arr.length > 50) arr = arr.slice(arr.length - 50);
        privSet(key, JSON.stringify(arr));
    }

    function readFallbacks(bookId) {
        if (!bookId) return [];
        var arr = safeJsonParse(privGet("mtp_fb:" + String(bookId)));
        return Array.isArray(arr) ? arr : [];
    }

    function stripInvisibleChars(text) {
        return String(text || "").replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]+/g, "");
    }

    function splitTextChunks(text, maxLen, maxLines, minTail) {
        var lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
        var limL = typeof maxLen === "number" && maxLen > 0 ? maxLen : 6000;
        var limN = typeof maxLines === "number" && maxLines > 0 ? maxLines : 180;
        var tailMin = typeof minTail === "number" && minTail > 0 ? minTail : 600;
        var chunks = [];
        var cur = "";
        var cnt = 0;
        for (var i = 0; i < lines.length; i++) {
            var ln = lines[i];
            var nextLen = cur.length + ln.length + (cur.length > 0 ? 1 : 0);
            if (cur.length > 0 && (nextLen > limL || cnt >= limN)) {
                chunks.push(cur);
                cur = ln;
                cnt = 1;
            } else {
                cur = cur.length > 0 ? (cur + "\n" + ln) : ln;
                cnt++;
            }
        }
        if (cur.length > 0) chunks.push(cur);
        if (chunks.length > 1 && chunks[chunks.length - 1].length < tailMin &&
            chunks[chunks.length - 2].length + chunks[chunks.length - 1].length + 1 <= limL) {
            var last = chunks.pop();
            chunks[chunks.length - 1] = chunks[chunks.length - 1] + "\n" + last;
        }
        return chunks;
    }

    function tryQtTranslate(text, mode, opts) {
        try {
            if (typeof Qt === "undefined" || !Qt || typeof Qt.translate !== "function") return "";
            var res = Qt.translate(String(text || ""), mode || "vp", opts || { first_capitalize: true });
            var out = "";
            if (typeof res === "string") out = res;
            else if (res && typeof res === "object" && typeof res.translateText === "string") out = res.translateText;
            return out && out.trim() ? out : "";
        } catch (e) {
            return "";
        }
    }

    function isTransportStatus(res) {
        if (!res) return true;
        var st = Number(res.status || 0);
        if (st === 0) return true;
        if (st === 504 && (!res.url || String(res.url) === "")) return true;
        return st === 504;
    }

    return {
        safeJsonParse: safeJsonParse,
        log: log,
        privGet: privGet,
        privSet: privSet,
        privRemove: privRemove,
        cacheGet: cacheGet,
        cacheSet: cacheSet,
        cacheRemove: cacheRemove,
        dbList: dbList,
        dbCount: dbCount,
        dbGet: dbGet,
        dbUpsertMap: dbUpsertMap,
        dbClear: dbClear,
        verGet: verGet,
        verBump: verBump,
        getBookInfo: getBookInfo,
        collectTocTitles: collectTocTitles,
        collectChapters: collectChapters,
        syncQtNames: syncQtNames,
        lockAcquire: lockAcquire,
        injectCookieOnce: injectCookieOnce,
        isOutOfMemoryError: isOutOfMemoryError,
        newCtx: newCtx,
        remainingMs: remainingMs,
        may: may,
        recordFallback: recordFallback,
        readFallbacks: readFallbacks,
        stripInvisibleChars: stripInvisibleChars,
        splitTextChunks: splitTextChunks,
        tryQtTranslate: tryQtTranslate,
        isTransportStatus: isTransportStatus
    };
})();
