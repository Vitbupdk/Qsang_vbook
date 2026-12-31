// Shared helpers for Local Bridge Translate vBook extension.
// IMPORTANT: Never call load() inside this file (vBook preprocessor does not support nested load()).

var DEFAULT_BRIDGE_URL = "http://127.0.0.1:18765";
var DEFAULT_LOCAL_BRIDGE_URL = "http://127.0.0.1:18765";
var DEFAULT_BRIDGE_MODE = "auto_failover";
var PRIMARY_PROBE_TIMEOUT_MS = 2500;
var PRIMARY_COOLDOWN_MS = 30000;
var PRIV_KEY_PRIMARY_DOWN = "lb_primary_down_until";
var PRIV_KEY_LAST_ROLE = "lb_last_active_role";
var DEFAULT_TIMEOUT_MS = 180000;
var DEFAULT_MODEL = "auto";
var DEFAULT_STYLE = "huyen-huyen";
var DEFAULT_PROFILE_MODEL = "antigravity-pro";
var DEFAULT_ROLLING_MODEL = "antigravity-flash";
var DEFAULT_PREFETCH_CHAPTERS = 3;
var PREFETCH_MAX_TOTAL_CHARS = 150000;
var HAN_REGEX = /[\u3400-\u9fff\uf900-\ufaff]/;

function readCfg(key, fallback) {
    try {
        if (typeof localConfig === "undefined" || !localConfig || typeof localConfig.getItem !== "function") {
            return fallback;
        }
        var val = localConfig.getItem(key, fallback);
        if (val === null || val === undefined || val === "") {
            return fallback;
        }
        return val;
    } catch (e) {
        return fallback;
    }
}

function readBool(key, fallback) {
    var defStr = fallback ? "true" : "false";
    var raw = readCfg(key, defStr);
    if (typeof raw === "boolean") {
        return raw;
    }
    return String(raw).trim().toLowerCase() === "true";
}

function readInt(key, fallback, minVal, maxVal) {
    var raw = readCfg(key, String(fallback));
    var num = parseInt(String(raw), 10);
    if (isNaN(num)) {
        num = fallback;
    }
    if (typeof minVal === "number" && num < minVal) {
        num = minVal;
    }
    if (typeof maxVal === "number" && num > maxVal) {
        num = maxVal;
    }
    return num;
}

function normalizeBridgeUrl(raw) {
    var url = String(raw || DEFAULT_BRIDGE_URL).trim();
    if (!url) {
        url = DEFAULT_BRIDGE_URL;
    }
    if (url.indexOf("http://") !== 0 && url.indexOf("https://") !== 0) {
        url = "http://" + url;
    }
    while (url.length > 0 && url.charAt(url.length - 1) === "/") {
        url = url.substring(0, url.length - 1);
    }
    return url;
}

function getBridgeUrl() {
    return normalizeBridgeUrl(readCfg("bridge_url", DEFAULT_BRIDGE_URL));
}

function getBridgeToken() {
    return String(readCfg("bridge_token", "")).trim();
}

function getTimeoutMs() {
    return readInt("request_timeout_ms", DEFAULT_TIMEOUT_MS, 10000, 300000);
}

function getBridgeMode() {
    var raw = String(readCfg("bridge_mode", DEFAULT_BRIDGE_MODE)).trim().toLowerCase();
    if (raw === "primary" || raw === "local" || raw === "auto_failover") {
        return raw;
    }
    return DEFAULT_BRIDGE_MODE;
}

function getLocalBridgeUrl() {
    return normalizeBridgeUrl(readCfg("local_bridge_url", DEFAULT_LOCAL_BRIDGE_URL));
}

function getLocalBridgeToken() {
    return String(readCfg("local_bridge_token", "")).trim();
}

function buildHeadersForToken(token) {
    var headers = {
        "Content-Type": "application/json",
        "Accept": "application/json"
    };
    var cleanToken = String(token || "").trim();
    if (cleanToken) {
        headers["X-Bridge-Token"] = cleanToken;
    }
    return headers;
}

function buildHeaders() {
    return buildHeadersForToken(getBridgeToken());
}

function getPrimaryEndpoint() {
    return {
        role: "primary",
        label: "Bridge chính (Mate 20X)",
        url: getBridgeUrl(),
        token: getBridgeToken()
    };
}

function getLocalEndpoint() {
    return {
        role: "local",
        label: "Bridge dự phòng (HONOR Local)",
        url: getLocalBridgeUrl(),
        token: getLocalBridgeToken()
    };
}

function getOrderedEndpoints() {
    var mode = getBridgeMode();
    var primary = getPrimaryEndpoint();
    var local = getLocalEndpoint();
    if (mode === "local") {
        return [local];
    }
    if (mode === "primary") {
        return [primary];
    }
    if (primary.url === local.url) {
        return [primary];
    }
    return [primary, local];
}

function isTransportFailure(res) {
    return !res || res.status === 504 || res.status === 0;
}

function readPrivateState(key) {
    try {
        if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.getItem !== "function") {
            return "";
        }
        var val = localStorage.getItem(key);
        return val === null || val === undefined ? "" : String(val);
    } catch (e) {
        return "";
    }
}

function writePrivateState(key, val) {
    try {
        if (typeof localStorage === "undefined" || !localStorage || typeof localStorage.setItem !== "function") {
            return;
        }
        localStorage.setItem(key, String(val), true);
    } catch (e) { }
}

function isPrimaryInCooldown() {
    var raw = readPrivateState(PRIV_KEY_PRIMARY_DOWN);
    var until = parseInt(raw, 10);
    if (isNaN(until) || until <= 0) return false;
    return Date.now() < until;
}

function setPrimaryCooldown(ms) {
    var dur = typeof ms === "number" && ms > 0 ? ms : PRIMARY_COOLDOWN_MS;
    writePrivateState(PRIV_KEY_PRIMARY_DOWN, String(Date.now() + dur));
}

function clearPrimaryCooldown() {
    writePrivateState(PRIV_KEY_PRIMARY_DOWN, "0");
}

function probeEndpointHealth(ep, timeoutMs) {
    var tMs = typeof timeoutMs === "number" ? timeoutMs : PRIMARY_PROBE_TIMEOUT_MS;
    var start = Date.now();
    var res = null;
    try {
        res = fetch(ep.url + "/health", {
            method: "GET",
            headers: buildHeadersForToken(ep.token),
            timeout: tMs
        });
    } catch (e) {
        res = null;
    }
    var elapsedMs = Date.now() - start;
    if (!res || !res.ok) {
        return {
            ok: false,
            status: res ? res.status : 0,
            elapsedMs: elapsedMs,
            data: null,
            res: res
        };
    }
    var body = "";
    try {
        body = typeof res.text === "function" ? res.text() : "";
    } catch (e) {
        body = "";
    }
    var data = safeJsonParse(body);
    return {
        ok: !!(data && data.ok === true),
        status: res.status,
        elapsedMs: elapsedMs,
        data: data,
        res: res
    };
}

function fetchBridge(path, opts) {
    var options = opts || {};
    var method = String(options.method || "GET").toUpperCase();
    var timeoutMs = typeof options.timeout === "number" ? options.timeout : 15000;
    var probeBeforeHeavy = options.probePrimaryBeforeHeavy === true;
    var endpoints = getOrderedEndpoints();
    var errors = [];

    for (var i = 0; i < endpoints.length; i++) {
        var ep = endpoints[i];
        var hasNext = i + 1 < endpoints.length;

        if (hasNext && ep.role === "primary" && probeBeforeHeavy) {
            if (isPrimaryInCooldown()) {
                logMessage("[Local Bridge] " + ep.label + " đang trong thời gian chờ hồi phục, chuyển thẳng sang " + endpoints[i + 1].label + "...");
                errors.push({ endpoint: ep, res: null });
                continue;
            }
            var probe = probeEndpointHealth(ep, PRIMARY_PROBE_TIMEOUT_MS);
            if (!probe.ok && isTransportFailure(probe.res)) {
                setPrimaryCooldown(PRIMARY_COOLDOWN_MS);
                logMessage("[Local Bridge] " + ep.label + " không phản hồi, tự chuyển sang " + endpoints[i + 1].label + "...");
                errors.push({ endpoint: ep, res: probe.res });
                continue;
            }
        }

        var bodyStr = options.body;
        if (typeof options.payloadBuilder === "function") {
            bodyStr = options.payloadBuilder(ep);
        }

        var fetchOpts = {
            method: method,
            headers: buildHeadersForToken(ep.token),
            timeout: timeoutMs
        };
        if (bodyStr !== undefined && bodyStr !== null) {
            fetchOpts.body = bodyStr;
        }

        var res = null;
        try {
            res = fetch(ep.url + path, fetchOpts);
        } catch (e) {
            res = null;
        }

        if (res && res.ok) {
            writePrivateState(PRIV_KEY_LAST_ROLE, ep.role);
            if (ep.role === "primary") clearPrimaryCooldown();
            return {
                ok: true,
                res: res,
                endpoint: ep,
                fallbackUsed: i > 0,
                errors: errors
            };
        }

        errors.push({ endpoint: ep, res: res });
        if (hasNext && isTransportFailure(res)) {
            if (ep.role === "primary") setPrimaryCooldown(PRIMARY_COOLDOWN_MS);
            logMessage("[Local Bridge] " + ep.label + " lỗi kết nối, tự chuyển sang " + endpoints[i + 1].label + "...");
            continue;
        }

        return {
            ok: false,
            res: res,
            endpoint: ep,
            fallbackUsed: i > 0,
            errors: errors
        };
    }

    var lastErr = errors.length > 0 ? errors[errors.length - 1] : { endpoint: getPrimaryEndpoint(), res: null };
    return {
        ok: false,
        res: lastErr.res,
        endpoint: lastErr.endpoint,
        fallbackUsed: errors.length > 1,
        errors: errors
    };
}

function mapMultiFetchError(outcome) {
    if (!outcome) {
        return "Không nhận được phản hồi từ Bridge.";
    }
    var errs = Array.isArray(outcome.errors) ? outcome.errors : [];
    if (errs.length >= 2) {
        var allTransport = true;
        for (var i = 0; i < errs.length; i++) {
            if (!isTransportFailure(errs[i].res)) {
                allTransport = false;
                break;
            }
        }
        if (allTransport) {
            return "Không kết nối được cả " + errs[0].endpoint.label + " (" + errs[0].endpoint.url + ") lẫn " +
                errs[1].endpoint.label + " (" + errs[1].endpoint.url + "). Hãy kiểm tra mạng Tailscale hoặc bật Bridge cục bộ trên HONOR.";
        }
    }
    return mapFetchError(outcome.res, outcome.endpoint ? outcome.endpoint.url : DEFAULT_BRIDGE_URL);
}

function safeJsonParse(raw) {
    if (!raw || typeof raw !== "string") {
        return null;
    }
    try {
        return JSON.parse(raw);
    } catch (e) {
        return null;
    }
}

function hasHanChars(text) {
    return HAN_REGEX.test(String(text || ""));
}

function isChineseToVietnamese(from, to) {
    var f = String(from || "").toLowerCase();
    var t = String(to || "").toLowerCase();
    var isZh = f === "zh" || f === "zh-cn" || f === "zh-tw" || f === "auto" || f === "";
    var isVi = t === "vi" || t === "";
    return isZh && isVi;
}

function hashHex(input) {
    var s = String(input || "");
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
}

function bookNoteKey(bookId) {
    return "custom_note_book_" + hashHex(bookId);
}

function extractTextMap(val) {
    if (val === null || val === undefined) {
        return "";
    }
    if (typeof val === "string" || typeof val === "number") {
        return String(val).trim();
    }
    if (typeof val === "object") {
        if (typeof val.raw === "string" && val.raw.trim()) {
            return val.raw.trim();
        }
        var keys = Object.keys(val);
        for (var i = 0; i < keys.length; i++) {
            var v = val[keys[i]];
            if (typeof v === "string" && v.trim()) {
                return v.trim();
            }
        }
    }
    return "";
}

function safeGetBookInfo() {
    try {
        if (typeof localBook === "undefined" || !localBook || typeof localBook.getInfo !== "function") {
            return null;
        }
        var info = localBook.getInfo();
        if (!info || typeof info !== "object") {
            return null;
        }
        var title = extractTextMap(info.name) || extractTextMap(info.title);
        var author = extractTextMap(info.author);
        var description = extractTextMap(info.description);
        var rawId = info.id || info.bookId || info.url || info.link || title || "";
        var totalChapter = parseInt(String(info.totalChapter || 0), 10);
        if (isNaN(totalChapter)) {
            totalChapter = 0;
        }
        var lastRead = parseInt(String(info.lastReadChapterIndex !== undefined ? info.lastReadChapterIndex : -1), 10);
        if (isNaN(lastRead)) {
            lastRead = -1;
        }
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

function parseGlossaryValueString(rawVal, defaultKind) {
    var s = String(rawVal || "").trim();
    if (!s) {
        return null;
    }
    if (s.charAt(0) === "{") {
        var obj = safeJsonParse(s);
        if (obj && typeof obj === "object") {
            var jDst = String(obj.dst || obj.value || obj.val || obj.target || "").trim();
            if (jDst) {
                return {
                    dst: jDst,
                    kind: String(obj.kind || obj.type || defaultKind || "term").trim() || "term",
                    note: String(obj.note || "").trim()
                };
            }
        }
    }
    if (s.indexOf(" | ") !== -1) {
        var parts = s.split(" | ");
        var pDst = String(parts[0] || "").trim();
        var pKind = String(parts[1] || defaultKind || "term").trim() || "term";
        var pNote = parts.length > 2 ? parts.slice(2).join(" | ").trim() : "";
        if (pDst) {
            return { dst: pDst, kind: pKind, note: pNote };
        }
    }
    return {
        dst: s,
        kind: defaultKind || "term",
        note: ""
    };
}

function formatGlossaryValueString(item) {
    var dst = String(item.dst || "").trim();
    var kind = String(item.kind || "term").trim() || "term";
    var note = String(item.note || "").trim();
    if (note) {
        return dst + " | " + kind + " | " + note;
    }
    if (kind && kind !== "term") {
        return dst + " | " + kind;
    }
    return dst;
}

function appendDictItems(targetMap, rawDict, defaultKind) {
    if (!rawDict) {
        return;
    }
    if (Array.isArray(rawDict)) {
        for (var i = 0; i < rawDict.length; i++) {
            var item = rawDict[i];
            if (!item || typeof item !== "object") {
                continue;
            }
            var src = String(item.src || item.key || item.name || item.source || "").trim();
            if (!src) {
                continue;
            }
            if (item.dst !== undefined || item.target !== undefined) {
                var dstDirect = String(item.dst || item.target || "").trim();
                if (dstDirect) {
                    targetMap[src] = {
                        src: src,
                        dst: dstDirect,
                        kind: String(item.kind || item.type || defaultKind || "term").trim() || "term",
                        note: String(item.note || "").trim()
                    };
                }
            } else {
                var parsedVal = parseGlossaryValueString(item.value !== undefined ? item.value : item.val, defaultKind);
                if (parsedVal && parsedVal.dst) {
                    targetMap[src] = {
                        src: src,
                        dst: parsedVal.dst,
                        kind: parsedVal.kind,
                        note: parsedVal.note
                    };
                }
            }
        }
        return;
    }
    if (typeof rawDict === "object") {
        var keys = Object.keys(rawDict);
        for (var k = 0; k < keys.length; k++) {
            var key = String(keys[k] || "").trim();
            var val = rawDict[keys[k]];
            if (!key) {
                continue;
            }
            if (typeof val === "string" || typeof val === "number") {
                var parsed = parseGlossaryValueString(val, defaultKind);
                if (parsed && parsed.dst) {
                    targetMap[key] = {
                        src: key,
                        dst: parsed.dst,
                        kind: parsed.kind,
                        note: parsed.note
                    };
                }
            } else if (val && typeof val === "object") {
                var vDst = String(val.dst || val.value || val.val || val.target || "").trim();
                if (vDst) {
                    targetMap[key] = {
                        src: key,
                        dst: vDst,
                        kind: String(val.kind || defaultKind || "term").trim() || "term",
                        note: String(val.note || "").trim()
                    };
                }
            }
        }
    }
}

function readLocalDbGlossary(bookId) {
    var items = [];
    try {
        if (typeof localDatabase === "undefined" || !localDatabase) {
            return items;
        }
        var rows = null;
        if (typeof localDatabase.list === "function") {
            rows = localDatabase.list(bookId || "", "bridge_glossary");
        } else if (typeof localDatabase.getAll === "function") {
            rows = localDatabase.getAll(bookId || "", "bridge_glossary");
        } else if (typeof localDatabase.getItems === "function") {
            rows = localDatabase.getItems("bridge_glossary");
        }
        if (rows) {
            var map = {};
            appendDictItems(map, rows, "term");
            var mKeys = Object.keys(map);
            for (var i = 0; i < mKeys.length; i++) {
                items.push(map[mKeys[i]]);
            }
        }
    } catch (e) {
        // Ignore unavailable localDatabase methods across vBook builds
    }
    return items;
}

function saveGlossaryToLocalDb(bookId, items) {
    if (!bookId || !Array.isArray(items) || items.length === 0) {
        return 0;
    }
    try {
        if (typeof localDatabase === "undefined" || !localDatabase) {
            return 0;
        }
        var rows = [];
        var entryMap = {};
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || !it.src || !it.dst) {
                continue;
            }
            var k = String(it.src).trim();
            var v = formatGlossaryValueString(it);
            if (!k) continue;
            entryMap[k] = v;
            rows.push({ key: k, value: v });
        }
        if (rows.length === 0) {
            return 0;
        }
        clearBookGlossaryCache(bookId);
        if (typeof localDatabase.upsertAll === "function") {
            localDatabase.upsertAll(bookId, "bridge_glossary", entryMap);
            return rows.length;
        }
        if (typeof localDatabase.upsert === "function") {
            var count = 0;
            for (var j = 0; j < rows.length; j++) {
                if (localDatabase.upsert(bookId, "bridge_glossary", rows[j].key, rows[j].value)) {
                    count += 1;
                }
            }
            return count;
        }
    } catch (e) {
        // Ignore localDatabase write errors
    }
    return 0;
}

function saveBookProfileToLocalDb(bookId, profile) {
    if (!bookId || !profile || typeof profile !== "object") {
        return false;
    }
    try {
        if (typeof localDatabase === "undefined" || !localDatabase) {
            return false;
        }
        var entries = {
            book_prompt: String(profile.book_prompt || ""),
            suggested_style: String(profile.suggested_style || ""),
            summary: String(profile.summary || ""),
            model_used: String(profile.model_used || ""),
            updated_at: String(profile.updated_at || "")
        };
        if (typeof localDatabase.upsertAll === "function") {
            localDatabase.upsertAll(bookId, "bridge_book_profile", entries);
            return true;
        }
        if (typeof localDatabase.upsert === "function") {
            var keys = Object.keys(entries);
            for (var i = 0; i < keys.length; i++) {
                localDatabase.upsert(bookId, "bridge_book_profile", keys[i], entries[keys[i]]);
            }
            return true;
        }
    } catch (e) {
        // Ignore localDatabase write errors
    }
    return false;
}

function readBookProfileFromLocalDb(bookId) {
    if (!bookId) {
        return null;
    }
    try {
        if (typeof localDatabase === "undefined" || !localDatabase) {
            return null;
        }
        var out = {};
        if (typeof localDatabase.get === "function") {
            var keys = ["book_prompt", "suggested_style", "summary", "model_used", "updated_at"];
            for (var i = 0; i < keys.length; i++) {
                var v = localDatabase.get(bookId, "bridge_book_profile", keys[i]);
                if (v !== null && v !== undefined && String(v).trim() !== "") {
                    out[keys[i]] = String(v).trim();
                }
            }
        } else if (typeof localDatabase.list === "function") {
            var rows = localDatabase.list(bookId, "bridge_book_profile") || [];
            for (var r = 0; r < rows.length; r++) {
                if (rows[r] && rows[r].key && rows[r].value !== undefined) {
                    out[String(rows[r].key)] = String(rows[r].value).trim();
                }
            }
        }
        return Object.keys(out).length > 0 ? out : null;
    } catch (e) {
        return null;
    }
}

function syncQtNamesToBook(items) {
    if (!Array.isArray(items) || items.length === 0) {
        return 0;
    }
    try {
        if (typeof localBook === "undefined" || !localBook || typeof localBook.addQtName !== "function") {
            return 0;
        }
        var added = 0;
        var allowed = { person: true, place: true, sect: true, title: true, item: true };
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || !it.src || !it.dst) {
                continue;
            }
            var kind = String(it.kind || "term").toLowerCase();
            if (!allowed[kind]) {
                continue;
            }
            try {
                localBook.addQtName(String(it.src).trim(), String(it.dst).trim());
                added += 1;
            } catch (e) {
                // Continue on individual add failure
            }
        }
        return added;
    } catch (e) {
        return 0;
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
        if (!Array.isArray(toc)) {
            return titles;
        }
        for (var i = 0; i < toc.length && titles.length < limit; i++) {
            var ch = toc[i];
            if (!ch) {
                continue;
            }
            var title = extractTextMap(ch.title) || extractTextMap(ch.name);
            if (title) {
                titles.push(title);
            }
        }
    } catch (e) {
        // Ignore unavailable TOC
    }
    return titles;
}

function collectSampleChapters(maxChapters, maxTotalChars) {
    var capChapters = typeof maxChapters === "number" ? maxChapters : 5;
    var capChars = typeof maxTotalChars === "number" ? maxTotalChars : 18000;
    var samples = [];
    if (capChapters <= 0 || capChars <= 0) {
        return samples;
    }
    try {
        if (
            typeof localBook === "undefined" ||
            !localBook ||
            typeof localBook.getTableOfContent !== "function" ||
            typeof localBook.getChapterContent !== "function"
        ) {
            return samples;
        }
        var toc = localBook.getTableOfContent();
        if (!Array.isArray(toc) || toc.length === 0) {
            return samples;
        }

        var candidateIndices = [];
        var seenIdx = {};
        function pushIdx(idx) {
            if (idx >= 0 && idx < toc.length && !seenIdx[idx]) {
                seenIdx[idx] = true;
                candidateIndices.push(idx);
            }
        }

        // Priority 1: first maxChapters chapters
        for (var i = 0; i < capChapters && i < toc.length; i++) {
            pushIdx(i);
        }
        // Priority 2: around lastReadChapterIndex
        var info = safeGetBookInfo();
        if (info && info.lastReadChapterIndex >= 0) {
            var center = info.lastReadChapterIndex;
            pushIdx(center);
            for (var delta = 1; delta <= capChapters; delta++) {
                pushIdx(center - delta);
                pushIdx(center + delta);
            }
        }
        // Priority 3: scan up to first 50 TOC items for any downloaded/cached chapter
        var scanLimit = Math.min(toc.length, 50);
        for (var s = 0; s < scanLimit; s++) {
            pushIdx(s);
        }

        var totalChars = 0;
        for (var c = 0; c < candidateIndices.length && samples.length < capChapters && totalChars < capChars; c++) {
            var idx = candidateIndices[c];
            var item = toc[idx];
            if (!item) {
                continue;
            }
            var pos = item.position !== undefined ? item.position : idx;
            var chObj = null;
            try {
                chObj = localBook.getChapterContent(pos);
            } catch (e) {
                chObj = null;
            }
            if (!chObj) {
                continue;
            }
            var content = extractTextMap(chObj.content !== undefined ? chObj.content : chObj);
            if (!content || content.length < 20) {
                continue;
            }
            var remaining = capChars - totalChars;
            if (content.length > remaining) {
                content = content.substring(0, remaining);
            }
            samples.push({
                position: pos,
                title: extractTextMap(item.title) || extractTextMap(item.name) || ("Chương " + (idx + 1)),
                content: content
            });
            totalChars += content.length;
        }
    } catch (e) {
        // Ignore chapter scan failure
    }
    return samples;
}

function collectRollingChapters(maxChapters, maxTotalChars) {
    var capChapters = typeof maxChapters === "number" ? maxChapters : 5;
    var capChars = typeof maxTotalChars === "number" ? maxTotalChars : 15000;
    var samples = [];
    if (capChapters <= 0 || capChars <= 0) {
        return samples;
    }
    try {
        if (
            typeof localBook === "undefined" ||
            !localBook ||
            typeof localBook.getTableOfContent !== "function" ||
            typeof localBook.getChapterContent !== "function"
        ) {
            return samples;
        }
        var toc = localBook.getTableOfContent();
        if (!Array.isArray(toc) || toc.length === 0) {
            return samples;
        }

        var candidateIndices = [];
        var seenIdx = {};
        function pushIdx(idx) {
            if (idx >= 0 && idx < toc.length && !seenIdx[idx]) {
                seenIdx[idx] = true;
                candidateIndices.push(idx);
            }
        }

        var info = safeGetBookInfo();
        var center = (info && info.lastReadChapterIndex >= 0)
            ? Math.min(info.lastReadChapterIndex, toc.length - 1)
            : (toc.length - 1);

        // Prioritize chapter currently being read, then expand symmetrically up to +-30 chapters
        pushIdx(center);
        for (var delta = 1; delta <= 30; delta++) {
            pushIdx(center + delta);
            pushIdx(center - delta);
        }

        var totalChars = 0;
        for (var c = 0; c < candidateIndices.length && samples.length < capChapters && totalChars < capChars; c++) {
            var idx = candidateIndices[c];
            var item = toc[idx];
            if (!item) {
                continue;
            }
            var pos = item.position !== undefined ? item.position : idx;
            var chObj = null;
            try {
                chObj = localBook.getChapterContent(pos);
            } catch (e) {
                chObj = null;
            }
            if (!chObj) {
                continue;
            }
            var content = extractTextMap(chObj.content !== undefined ? chObj.content : chObj);
            if (!content || content.length < 20) {
                continue;
            }
            var remaining = capChars - totalChars;
            if (content.length > remaining) {
                content = content.substring(0, remaining);
            }
            samples.push({
                position: pos,
                title: extractTextMap(item.title) || extractTextMap(item.name) || ("Chương " + (idx + 1)),
                content: content
            });
            totalChars += content.length;
        }
    } catch (e) {
        // Ignore rolling scan failure
    }
    return samples;
}

var GLOSSARY_CACHE_PREFIX = "lb_gloss_cache_v1:";
var GLOSSARY_CACHE_TTL_MS = 10 * 60 * 1000;

function clearBookGlossaryCache(bookId) {
    if (!bookId) return;
    try {
        if (typeof cacheStorage !== "undefined" && cacheStorage && typeof cacheStorage.removeItem === "function") {
            cacheStorage.removeItem(GLOSSARY_CACHE_PREFIX + String(bookId));
        }
    } catch (e) {}
}

function collectAllBookGlossary(maxItems, bypassCache) {
    var limit = typeof maxItems === "number" ? maxItems : 1000;
    var info = safeGetBookInfo();
    var bookId = info && info.id ? String(info.id) : "";

    if (!bypassCache && bookId) {
        try {
            if (typeof cacheStorage !== "undefined" && cacheStorage && typeof cacheStorage.getItem === "function") {
                var rawCache = cacheStorage.getItem(GLOSSARY_CACHE_PREFIX + bookId);
                if (rawCache) {
                    var parsed = safeJsonParse(rawCache);
                    if (parsed && Array.isArray(parsed.items) && (Date.now() - Number(parsed.at || 0) < GLOSSARY_CACHE_TTL_MS)) {
                        return parsed.items.length > limit ? parsed.items.slice(0, limit) : parsed.items;
                    }
                }
            }
        } catch (eCache) {}
    }

    var merged = {};
    try {
        if (typeof localBook !== "undefined" && localBook) {
            if (typeof localBook.getQtVietPhrases === "function") {
                appendDictItems(merged, localBook.getQtVietPhrases(), "term");
            }
            if (typeof localBook.getQtNames === "function") {
                appendDictItems(merged, localBook.getQtNames(), "person");
            }
            if (typeof localBook.getNames === "function") {
                appendDictItems(merged, localBook.getNames(), "person");
            }
        }
    } catch (e) {
        // localBook may be null or partial
    }
    var dbItems = readLocalDbGlossary(bookId);
    appendDictItems(merged, dbItems, "term");

    var keys = Object.keys(merged);
    keys.sort(function (a, b) {
        return b.length - a.length;
    });
    var fullList = [];
    for (var i = 0; i < keys.length && fullList.length < 5000; i++) {
        fullList.push(merged[keys[i]]);
    }

    if (bookId) {
        try {
            if (typeof cacheStorage !== "undefined" && cacheStorage && typeof cacheStorage.setItem === "function") {
                cacheStorage.setItem(GLOSSARY_CACHE_PREFIX + bookId, JSON.stringify({ at: Date.now(), items: fullList }));
            }
        } catch (eSave) {}
    }
    return fullList.length > limit ? fullList.slice(0, limit) : fullList;
}

function extractMatchedBookGlossary(text, maxItems) {
    var limit = typeof maxItems === "number" ? maxItems : 120;
    if (!hasHanChars(text)) {
        return [];
    }
    var srcText = String(text || "");
    var allItems = collectAllBookGlossary(5000);
    var matched = [];
    for (var i = 0; i < allItems.length && matched.length < limit; i++) {
        var entry = allItems[i];
        if (entry && entry.src && srcText.indexOf(entry.src) !== -1) {
            matched.push(entry);
        }
    }
    return matched;
}

function tryQtTranslate(text, source) {
    try {
        if (typeof Qt === "undefined" || !Qt || typeof Qt.translate !== "function") {
            return null;
        }
        var isToc = source === "tableOfContent";
        var res = Qt.translate(text, "vp", {
            chapter_name: isToc,
            first_line_chapter_name: isToc,
            first_capitalize: true
        });
        var out = "";
        if (typeof res === "string") {
            out = res;
        } else if (res && typeof res === "object" && typeof res.translateText === "string") {
            out = res.translateText;
        }
        if (out && out.trim().length > 0) {
            return out;
        }
    } catch (e) {
        return null;
    }
    return null;
}

function stripInvisibleChars(text) {
    return String(text || "").replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]+/g, "");
}

function isOutOfMemoryError(err) {
    var msg = err && err.message ? String(err.message) : String(err || "");
    return /OutOfMemoryError|Java heap space|Failed to allocate a \d+ byte allocation/i.test(msg);
}

function cleanBridgeOutput(text) {
    var s = String(text || "").trim();
    s = s.replace(/^\x60{3}[a-zA-Z0-9_-]*\s*\r?\n?/, "").replace(/\r?\n?\x60{3}\s*$/, "");
    s = s.replace(/^<(input|result|output)>\s*/i, "").replace(/\s*<\/(input|result|output)>$/i, "");
    return s.trim();
}

function splitTextIntoChunks(text, maxLen, maxLines, minTail) {
    var lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    var limitLen = typeof maxLen === "number" && maxLen > 0 ? maxLen : 6000;
    var limitLines = typeof maxLines === "number" && maxLines > 0 ? maxLines : 180;
    var tailMin = typeof minTail === "number" && minTail > 0 ? minTail : 800;
    var chunks = [];
    var cur = "";
    var count = 0;

    for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        var nextLen = cur.length + ln.length + (cur.length > 0 ? 1 : 0);
        if (cur.length > 0 && (nextLen > limitLen || count >= limitLines)) {
            chunks.push(cur);
            cur = ln;
            count = 1;
        } else {
            cur = cur.length > 0 ? (cur + "\n" + ln) : ln;
            count += 1;
        }
    }
    if (cur.length > 0) chunks.push(cur);
    if (chunks.length > 1 && chunks[chunks.length - 1].length < tailMin) {
        var last = chunks.pop();
        chunks[chunks.length - 1] = chunks[chunks.length - 1] + "\n" + last;
    }
    return chunks;
}

function patchRemainingHanLines(text) {
    var s = String(text || "");
    if (!hasHanChars(s)) return s;
    var lines = s.split("\n");
    var out = [];
    for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        if (hasHanChars(ln)) {
            var patched = tryQtTranslate(ln, "chapterContent");
            if (patched && !hasHanChars(patched)) {
                out.push(patched.trim());
                continue;
            }
        }
        out.push(ln);
    }
    return out.join("\n");
}

function logMessage(msg) {
    try {
        if (typeof Log !== "undefined" && Log && typeof Log.log === "function") {
            Log.log(String(msg));
            return;
        }
        if (typeof Console !== "undefined" && Console && typeof Console.log === "function") {
            Console.log(String(msg));
            return;
        }
        if (typeof Log !== "undefined" && Log && typeof Log.d === "function") {
            Log.d(String(msg));
            return;
        }
        if (typeof console !== "undefined" && console && typeof console.log === "function") {
            console.log(String(msg));
        }
    } catch (e) {
        // Ignore logging failure
    }
}

function mapFetchError(res, bridgeUrl) {
    if (!res) {
        return "Không nhận được phản hồi từ Local Bridge tại " + bridgeUrl + ".";
    }
    if (res.status === 504) {
        return "Không kết nối được Local Bridge tại " + bridgeUrl + ". Hãy kiểm tra bridge đang chạy (bridge_ctl.sh status).";
    }
    var rawText = "";
    try {
        rawText = typeof res.text === "function" ? res.text() : "";
    } catch (e) {
        rawText = "";
    }
    var data = safeJsonParse(rawText);
    if (data && data.error && data.error.message) {
        return "[Bridge " + (data.error.code || res.status) + "] " + data.error.message;
    }
    return "Local Bridge trả lỗi HTTP " + res.status + (rawText ? ": " + rawText.substring(0, 200) : "");
}

function normalizeNewlinesSimple(text) {
    return String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

function stripHtmlForMatch(text) {
    var s = String(text || "");
    s = s.replace(/<br\s*\/?>/gi, "\n");
    s = s.replace(/<\/p>/gi, "\n\n");
    s = s.replace(/<[^>]+>/g, "");
    s = s.replace(/&nbsp;/gi, " ");
    s = s.replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&").replace(/&quot;/gi, "\"");
    return normalizeNewlinesSimple(s);
}

function formatPrefetchText(rawContent, title, mode, sep) {
    var body = mode === "strip_html" || mode === "title_strip_html"
        ? stripHtmlForMatch(rawContent)
        : String(rawContent || "");
    if (!body.trim()) {
        return "";
    }
    if ((mode === "title_prefix" || mode === "title_strip_html") && title) {
        if (body.trim().indexOf(title) === 0) {
            return body;
        }
        return title + (sep || "\n\n") + body;
    }
    return body;
}

function detectPrefetchTransform(currentRawText, chapterContent, chapterTitle) {
    var curNorm = normalizeNewlinesSimple(currentRawText);
    var rawNorm = normalizeNewlinesSimple(chapterContent);
    var strippedNorm = stripHtmlForMatch(chapterContent);
    var titleNorm = normalizeNewlinesSimple(chapterTitle);

    if (rawNorm && curNorm === rawNorm) {
        return { matched: true, mode: "raw", sep: "\n\n" };
    }
    if (strippedNorm && curNorm === strippedNorm) {
        return { matched: true, mode: "strip_html", sep: "\n\n" };
    }
    if (titleNorm && rawNorm) {
        var seps = ["\n\n", "\n"];
        for (var i = 0; i < seps.length; i++) {
            var sp = seps[i];
            if (curNorm === normalizeNewlinesSimple(titleNorm + sp + rawNorm)) {
                return { matched: true, mode: "title_prefix", sep: sp };
            }
            if (strippedNorm && curNorm === normalizeNewlinesSimple(titleNorm + sp + strippedNorm)) {
                return { matched: true, mode: "title_strip_html", sep: sp };
            }
        }
    }
    return { matched: false, mode: "raw", sep: "\n\n" };
}

function collectPrefetchChapters(currentRawText, count, sendDict) {
    var cap = parseInt(String(count || 0), 10);
    if (isNaN(cap) || cap <= 0) {
        return [];
    }
    if (cap > 5) {
        cap = 5;
    }
    var items = [];
    try {
        if (
            typeof localBook === "undefined" ||
            !localBook ||
            typeof localBook.getTableOfContent !== "function" ||
            typeof localBook.getChapterContent !== "function"
        ) {
            return items;
        }
        var toc = localBook.getTableOfContent();
        if (!Array.isArray(toc) || toc.length === 0) {
            return items;
        }

        var info = safeGetBookInfo();
        var center = (info && info.lastReadChapterIndex >= 0 && info.lastReadChapterIndex < toc.length)
            ? info.lastReadChapterIndex
            : 0;

        var probeIndices = [];
        var seenProbe = {};
        function addProbe(idx) {
            if (idx >= 0 && idx < toc.length && !seenProbe[idx]) {
                seenProbe[idx] = true;
                probeIndices.push(idx);
            }
        }
        addProbe(center);
        addProbe(center + 1);
        addProbe(center - 1);
        addProbe(center + 2);
        addProbe(center - 2);
        addProbe(0);

        var matchedIdx = -1;
        var transform = { matched: false, mode: "raw", sep: "\n\n" };

        for (var p = 0; p < probeIndices.length; p++) {
            var pIdx = probeIndices[p];
            var pItem = toc[pIdx];
            if (!pItem) {
                continue;
            }
            var pPos = pItem.position !== undefined ? pItem.position : pIdx;
            var pObj = null;
            try {
                pObj = localBook.getChapterContent(pPos);
            } catch (e) {
                pObj = null;
            }
            if (!pObj) {
                continue;
            }
            var pContent = extractTextMap(pObj.content !== undefined ? pObj.content : pObj);
            if (!pContent) {
                continue;
            }
            var pTitle = extractTextMap(pItem.title) || extractTextMap(pItem.name);
            var detected = detectPrefetchTransform(currentRawText, pContent, pTitle);
            if (detected.matched) {
                matchedIdx = pIdx;
                transform = detected;
                break;
            }
        }

        if (matchedIdx < 0) {
            if (info && info.lastReadChapterIndex >= 0 && info.lastReadChapterIndex < toc.length) {
                matchedIdx = info.lastReadChapterIndex;
            } else {
                return items;
            }
        }

        var totalChars = 0;
        for (var step = 1; step <= cap; step++) {
            var nextIdx = matchedIdx + step;
            if (nextIdx < 0 || nextIdx >= toc.length) {
                break;
            }
            var nItem = toc[nextIdx];
            if (!nItem) {
                continue;
            }
            var nPos = nItem.position !== undefined ? nItem.position : nextIdx;
            var nObj = null;
            try {
                nObj = localBook.getChapterContent(nPos);
            } catch (e) {
                nObj = null;
            }
            if (!nObj) {
                continue;
            }
            var nRaw = extractTextMap(nObj.content !== undefined ? nObj.content : nObj);
            if (!nRaw || nRaw.length < 20) {
                continue;
            }
            var nTitle = extractTextMap(nItem.title) || extractTextMap(nItem.name);
            var formatted = formatPrefetchText(nRaw, nTitle, transform.mode, transform.sep);
            if (!formatted || formatted.length < 20 || formatted.length > 40000) {
                continue;
            }
            if (totalChars + formatted.length > PREFETCH_MAX_TOTAL_CHARS) {
                break;
            }
            var itemGlossary = sendDict ? extractMatchedBookGlossary(formatted, 120) : [];
            items.push({
                text: formatted,
                source: "chapterContent",
                position: nPos,
                book_glossary: itemGlossary
            });
            totalChars += formatted.length;
        }
    } catch (e) {
        return [];
    }
    return items;
}

function getDefaultStyles() {
    return [
        { id: "huyen-huyen", name: "Huyền huyễn / Tiên hiệp", description: "Hán Việt chuẩn tu chân, cảnh giới, chiêu thức hào hùng, xưng hô cổ trang" },
        { id: "kiem-hiep", name: "Kiếm hiệp / Võ lâm", description: "Giang hồ cổ điển, đao kiếm sảng khoái, xưng hô hiệp khách" },
        { id: "do-thi", name: "Đô thị hiện đại", description: "Tự nhiên, đời thường, giữ tên riêng Hán Việt nhưng lời thoại hiện đại" },
        { id: "khoa-huyen", name: "Khoa huyễn / Mạt thế", description: "Sắc gọn, chuẩn thuật ngữ khoa học, cơ giáp, sinh tồn" },
        { id: "ngon-tinh-co-dai", name: "Ngôn tình cổ đại", description: "Uyển chuyển, tinh tế, cung đấu / gia đấu đúng lễ nghi" },
        { id: "ngon-tinh-hien-dai", name: "Ngôn tình hiện đại", description: "Nhẹ nhàng, tự nhiên, lời thoại tình cảm hiện đại" },
        { id: "lich-su-quan-su", name: "Lịch sử / Quân sự", description: "Trang trọng, chuẩn chức quan, binh pháp, địa danh cổ" },
        { id: "trinh-tham-kinh-di", name: "Trinh thám / Kinh dị", description: "Lạnh lẽo, hồi hộp, câu văn dồn nén tạo không khí" },
        { id: "vo-han-luu", name: "Vô hạn lưu / Phó bản", description: "Nhịp nhanh, chuẩn thông báo hệ thống / quy tắc phó bản" },
        { id: "game-he-thong", name: "Game / Hệ thống", description: "Rõ bảng chỉ số, kỹ năng, trang bị, nhiệm vụ" },
        { id: "dien-van-chua-lanh", name: "Điền văn / Đời thường", description: "Nhẹ nhàng, ấm áp, từ ngữ mộc mạc gần gũi" },
        { id: "bien-tap", name: "Biên tập bản convert", description: "Chuyển văn phong convert thô thành tiếng Việt mượt, giữ nguyên ý" },
        { id: "tu-nhien", name: "Tự nhiên đa ngôn ngữ", description: "Dịch chính xác, mạch lạc, phù hợp mọi thể loại và ngôn ngữ" }
    ];
}
