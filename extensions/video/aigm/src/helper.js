// helper.js - ham dung chung cho Gimy (MacCMS v10, zh-Hant).
// Script nap file config.js va file rate-limit.js truoc file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : BASE_URL;
}

function absUrl(url) {
    var s = String(url === undefined || url === null ? "" : url).trim();
    if (!s) return "";
    if (s.indexOf("http://") === 0 || s.indexOf("https://") === 0) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    return BASE_URL + (s.charAt(0) === "/" ? s : ("/" + s));
}

function escapeRegex(s) {
    return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeUrl(url) {
    var s = absUrl(url);
    if (!s) return BASE_URL + "/";
    var i = 0;
    for (i = 0; i < MIRRORS.length; i++) {
        var host = String(MIRRORS[i] || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "");
        if (!host) continue;
        var re = new RegExp("^https?://(www\\.)?" + escapeRegex(host), "i");
        if (re.test(s)) return s.replace(re, BASE_URL);
    }
    return s;
}

function decodeEntities(s) {
    var t = String(s === undefined || s === null ? "" : s);
    t = t.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">").replace(/&quot;/gi, "\"").replace(/&#0?39;/g, "'");
    t = t.replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
    return t.replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(parseInt(d, 10)); });
}

function cleanText(s) {
    var t = decodeEntities(String(s === undefined || s === null ? "" : s).replace(/<[^>]+>/g, " "));
    return t.replace(/\s+/g, " ").trim();
}

function isCfChallenge(status, text) {
    if (status !== 403 && status !== 503) return false;
    var s = String(text || "");
    return s.indexOf("Just a moment") !== -1 || s.indexOf("Attention Required!") !== -1 ||
        s.indexOf("_cf_chl_opt") !== -1 || s.indexOf("challenge-platform") !== -1;
}

function sleepBackoff(ms) {
    try { if (typeof sleep === "function") { sleep(ms); return; } } catch (e1) { }
    var end = Date.now() + (Number(ms) || 0);
    while (Date.now() < end) { }
}

function unwrapJsonHtml(text) {
    var s = String(text || "");
    var t = s.trim();
    if (t.length >= 2 && t.charAt(0) === "\"" && t.charAt(t.length - 1) === "\"") {
        try {
            var parsed = JSON.parse(t);
            if (typeof parsed === "string") return parsed;
        } catch (e) { }
    }
    return s;
}

function requestRaw(url, opts) {
    opts = opts || {};
    var origin = originOf(url);
    var headers = { "Referer": opts.referer || (BASE_URL + "/") };
    if (opts.accept) headers["Accept"] = opts.accept;
    if (opts.xhr) headers["X-Requested-With"] = "XMLHttpRequest";
    var maxAttempts = 3;
    var lastStatus = 0;
    var attempt = 0;
    for (attempt = 0; attempt < maxAttempts; attempt++) {
        try { if (typeof rateLimitDelay === "function") rateLimitDelay(origin, 400, 900); } catch (e0) { }
        var res = null;
        try {
            res = fetch(url, { headers: headers });
        } catch (e1) {
            if (attempt < maxAttempts - 1) {
                sleepBackoff(1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 400));
                continue;
            }
            return { ok: false, status: 0, error: "Lỗi kết nối tới " + origin + ": " + e1 };
        }
        if (!res) return { ok: false, status: 0, error: "Không nhận được phản hồi từ máy chủ." };
        lastStatus = res.status || 0;
        var body = "";
        try { body = typeof res.text === "function" ? String(res.text() || "") : String(res.text || ""); } catch (e2) { body = ""; }
        if (res.ok) return { ok: true, status: lastStatus, text: unwrapJsonHtml(body) };
        if (isCfChallenge(lastStatus, body)) {
            return { ok: false, status: lastStatus, blocked: true, error: "Nguồn Gimy đang bật xác minh Cloudflare (HTTP " + lastStatus + "). Mở trang nguồn trong app rồi thử lại." };
        }
        if (lastStatus === 429 || lastStatus === 405 || lastStatus === 503) {
            if (attempt < maxAttempts - 1) {
                sleepBackoff(1200 * Math.pow(2, attempt) + Math.floor(Math.random() * 500));
                continue;
            }
            if (lastStatus === 429 || lastStatus === 405) {
                try { if (typeof setCooldown === "function") setCooldown(origin, 180000); } catch (e3) { }
                return { ok: false, status: lastStatus, rateLimited: true, error: "Nguồn Gimy đang tạm chặn (HTTP " + lastStatus + "), thử lại sau 3 phút." };
            }
        }
        return { ok: false, status: lastStatus, error: "Máy chủ trả lỗi HTTP " + lastStatus + "." };
    }
    return { ok: false, status: lastStatus, error: "Không tải được dữ liệu sau " + maxAttempts + " lần thử." };
}

function fetchWithMirrors(pathOrUrl, opts) {
    var s = String(pathOrUrl || "");
    if (s.indexOf("http://") === 0 || s.indexOf("https://") === 0) return requestRaw(s, opts);
    var path = s.charAt(0) === "/" ? s : ("/" + s);
    var list = [BASE_URL];
    var i = 0;
    for (i = 0; i < MIRRORS.length; i++) {
        if (MIRRORS[i] && MIRRORS[i] !== BASE_URL) list.push(MIRRORS[i]);
    }
    var last = { ok: false, status: 0, error: "Không có mirror khả dụng." };
    for (i = 0; i < list.length; i++) {
        last = requestRaw(list[i] + path, opts);
        if (last.ok) { BASE_URL = list[i]; return last; }
        if (last.blocked || last.rateLimited) return last;
    }
    return last;
}

function fetchJson(pathOrUrl, opts) {
    opts = opts || {};
    opts.accept = "application/json";
    var r = fetchWithMirrors(pathOrUrl, opts);
    if (!r.ok) return r;
    try { return { ok: true, data: JSON.parse(r.text) }; }
    catch (e) { return { ok: false, status: r.status, error: "Phản hồi JSON từ Gimy không hợp lệ." }; }
}

function safeParseHtml(html) {
    try { if (typeof Html !== "undefined" && Html && typeof Html.parse === "function") return Html.parse(String(html || "")); } catch (e) { }
    return null;
}

function safeSelect(root, css) {
    if (!root || typeof root.select !== "function") return null;
    try { return root.select(css); } catch (e) { return null; }
}

function eachEl(els, fn) {
    if (!els || typeof fn !== "function") return;
    var i = 0;
    if (typeof els.size === "function" && typeof els.get === "function") {
        var n = els.size();
        for (i = 0; i < n; i++) fn(els.get(i), i);
    } else if (typeof els.length === "number") {
        for (i = 0; i < els.length; i++) fn(els[i], i);
    } else if (typeof els.forEach === "function") {
        els.forEach(fn);
    }
}

function elAttr(el, name) {
    if (!el || typeof el.attr !== "function") return "";
    try { return String(el.attr(name) || ""); } catch (e) { return ""; }
}

function elText(el) {
    if (!el || typeof el.text !== "function") return "";
    try { return cleanText(el.text()); } catch (e) { return ""; }
}

function setPageParam(url, page) {
    var n = parseInt(page, 10);
    if (isNaN(n) || n < 1) n = 1;
    if (/[?&]page=\d+/.test(url)) return url.replace(/([?&])page=\d+/, "$1page=" + n);
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "page=" + n;
}

function mapAjaxList(json) {
    var out = { items: [], next: "" };
    if (!json || !json.list || !json.list.length) return out;
    var seen = {};
    var i = 0;
    for (i = 0; i < json.list.length; i++) {
        var it = json.list[i];
        if (!it) continue;
        var rel = it.detail_link ? String(it.detail_link) : (it.vod_id ? ("/index.php/vod/player/id/" + it.vod_id + "/sid/1/nid/1.html") : "");
        if (!rel) continue;
        var link = absUrl(rel);
        if (seen[link]) continue;
        seen[link] = true;
        var desc = [];
        if (it.vod_year) desc.push(String(it.vod_year));
        if (it.vod_area) desc.push(String(it.vod_area));
        if (it.vod_class) desc.push(String(it.vod_class));
        out.items.push({
            name: String(it.vod_name || it.vod_name_s || it.vod_id || "").trim(),
            cover: absUrl(it.vod_pic || it.vod_pic_thumb || ""),
            referrerpolicy: "no-referrer",
            link: link,
            description: desc.join(" - "),
            tag: it.vod_remarks ? String(it.vod_remarks) : "",
            host: BASE_URL
        });
    }
    var cur = parseInt(json.page, 10);
    var total = parseInt(json.pagecount, 10);
    if (!isNaN(cur) && !isNaN(total) && cur < total && out.items.length > 0) out.next = String(cur + 1);
    return out;
}

function base64Decode(str) {
    var tbl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    var clean = String(str || "").replace(/[^A-Za-z0-9\+\/\=]/g, "");
    var out = "";
    var i = 0;
    while (i < clean.length) {
        var e1 = tbl.indexOf(clean.charAt(i++));
        var e2 = tbl.indexOf(clean.charAt(i++));
        var e3 = tbl.indexOf(clean.charAt(i++));
        var e4 = tbl.indexOf(clean.charAt(i++));
        if (e1 === -1 || e2 === -1) break;
        out += String.fromCharCode((e1 << 2) | (e2 >> 4));
        if (e3 !== 64 && e3 !== -1) out += String.fromCharCode(((e2 & 15) << 4) | (e3 >> 2));
        if (e4 !== 64 && e4 !== -1) out += String.fromCharCode(((e3 & 3) << 6) | e4);
    }
    return out;
}

function decodePlayerUrl(rawUrl, encrypt) {
    var u = String(rawUrl || "").trim();
    if (!u) return "";
    var enc = parseInt(encrypt, 10);
    if (enc === 2) u = base64Decode(u);
    if (enc === 1 || enc === 2) {
        u = u.replace(/%u([0-9A-Fa-f]{4})/g, function (_, hex) { return String.fromCharCode(parseInt(hex, 16)); });
        try { u = decodeURIComponent(u); } catch (e) { try { if (typeof unescape === "function") u = unescape(u); } catch (e2) { } }
    }
    return u.replace(/\\\//g, "/").replace(/\\u002[fF]/g, "/").trim();
}

function extractBalancedJson(html, start) {
    var depth = 0, inStr = false, esc = false, i = 0;
    for (i = start; i < html.length && i < start + 65536; i++) {
        var ch = html.charAt(i);
        if (inStr) {
            if (esc) esc = false;
            else if (ch === "\\") esc = true;
            else if (ch === "\"") inStr = false;
        } else if (ch === "\"") {
            inStr = true;
        } else if (ch === "{") {
            depth++;
        } else if (ch === "}") {
            depth--;
            if (depth === 0) {
                try { return JSON.parse(html.substring(start, i + 1)); } catch (e) { return null; }
            }
        }
    }
    return null;
}

function extractPlayerAaaa(html) {
    var s = String(html || "");
    var m = /\b(?:player_aaaa|player_data)\s*=\s*\{/.exec(s);
    if (!m) return null;
    var obj = extractBalancedJson(s, m.index + m[0].length - 1);
    if (!obj) return null;
    var u = decodePlayerUrl(obj.url || "", obj.encrypt || 0);
    if (u.indexOf("//") === 0) u = "https:" + u;
    return {
        raw: obj, url: u, from: obj.from ? String(obj.from) : "",
        id: obj.id ? String(obj.id) : "", sid: obj.sid ? String(obj.sid) : "1",
        nid: obj.nid ? String(obj.nid) : "1", vod: obj.vod_data || null
    };
}

function isDirectStreamPath(u) {
    var s = String(u || "");
    if (s.indexOf("http://") !== 0 && s.indexOf("https://") !== 0) return false;
    return /\.(m3u8|mp4)$/i.test(s.split("?")[0].split("#")[0]);
}

function extractEmbeddedStreamParam(u) {
    var m = String(u || "").match(/[?&](?:url|v|src|play)=([^&#]+)/i);
    if (!m) return "";
    var v = m[1];
    try { v = decodeURIComponent(v); } catch (e) { }
    return isDirectStreamPath(v) ? v : "";
}

function findStreamInHtml(html) {
    var s = String(html || "");
    var p = extractPlayerAaaa(s);
    if (p && p.url && p.url.indexOf("http") === 0) {
        var inner = extractEmbeddedStreamParam(p.url);
        return { url: inner || p.url, from: p.from, sid: p.sid, nid: p.nid };
    }
    var m = s.match(/(?:https?:\/\/|https?:\\\/\\\/)[^"'\s<>]+\.m3u8[^"'\s<>]*/i);
    if (m) return { url: m[0].replace(/\\\//g, "/").replace(/\\u002[fF]/g, "/"), from: "m3u8", sid: "1", nid: "1" };
    m = s.match(/(?:https?:\/\/|https?:\\\/\\\/)[^"'\s<>]+\.mp4[^"'\s<>]*/i);
    if (m) return { url: m[0].replace(/\\\//g, "/").replace(/\\u002[fF]/g, "/"), from: "mp4", sid: "1", nid: "1" };
    return null;
}

function extractPlayHash(url) {
    var s = String(url || "");
    var m = s.match(/\/play\/([A-Za-z0-9]+)/);
    if (m) return m[1];
    m = s.match(/\/detail\/(\d+)(?:\.html)?/i);
    return m ? m[1] : "";
}

function extractCanonicalHash(html, fallbackUrl) {
    var h = extractPlayHash(fallbackUrl);
    if (h) return h;
    var m = String(html || "").match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
    return m ? extractPlayHash(m[1]) : "";
}

function parsePlayFromUrl(href, hash, vodId) {
    var s = String(href || "").trim();
    if (!s || s.indexOf("javascript:") === 0 || s.charAt(0) === "#") return null;
    var m = null;
    if (hash) {
        var eh = escapeRegex(hash);
        m = new RegExp("/play/" + eh + "[-/_](\\d+)[-/_](\\d+)(?:\\.html)?(?:[?#]|$)", "i").exec(s);
        if (m) return { sid: m[1], nid: m[2], explicit: true };
        m = new RegExp("/play/" + eh + "[-/_](\\d+)(?:\\.html)?(?:[?#]|$)", "i").exec(s);
        if (m) return { sid: "1", nid: m[1], explicit: true };
        m = new RegExp("/play/" + eh + "(?:\\.html)?\\?([^#]+)", "i").exec(s);
        if (m) {
            var mEp = /(?:^|&)ep=(\d+)-(\d+)(?:&|$)/i.exec(m[1]);
            if (mEp) return { sid: mEp[1], nid: mEp[2], explicit: true };
            var ms = /(?:^|&)(?:sid|source|line|from)=([^&]+)/i.exec(m[1]);
            var mn = /(?:^|&)(?:nid|ep|e|num|episode|index)=([^&]+)/i.exec(m[1]);
            if (ms || mn) return { sid: ms ? ms[1] : "1", nid: mn ? mn[1] : "1", explicit: true };
        }
        if (new RegExp("/play/" + eh + "(?:\\.html)?$", "i").test(s)) return { sid: "1", nid: "1", explicit: false };
    }
    if (vodId) {
        var ev = escapeRegex(vodId);
        m = new RegExp("/vod/play(?:er)?/id/" + ev + "/sid/(\\d+)/nid/(\\d+)", "i").exec(s);
        if (m) return { sid: m[1], nid: m[2], explicit: true };
        m = new RegExp("/vodplay/" + ev + "-(\\d+)-(\\d+)", "i").exec(s);
        if (m) return { sid: m[1], nid: m[2], explicit: true };
    }
    return null;
}

function parseInlineServers(html) {
    var s = String(html || "").replace(/\\\//g, "/");
    if (s.indexOf("$http") === -1) return [];
    var m = s.match(/["']([^"'<>]{0,80}\$https?:\/\/[^"'<>]+\.(?:m3u8|mp4)[^"'<>]*)["']/i);
    if (!m) return [];
    var groups = m[1].split("$$$");
    var out = [], g = 0;
    for (g = 0; g < groups.length; g++) {
        var parts = groups[g].split("#");
        var eps = [], p = 0;
        for (p = 0; p < parts.length; p++) {
            var kv = parts[p].split("$");
            if (kv.length >= 2 && isDirectStreamPath(kv[1].trim())) {
                eps.push({ name: cleanText(kv[0]) || ("第" + (eps.length + 1) + "集"), url: kv[1].trim() });
            }
        }
        if (eps.length > 0) out.push(eps);
    }
    return out;
}

function pTrim(s) {
    return String(s === undefined || s === null ? "" : s).replace(/^\s+|\s+$/g, "");
}

function pOrigin(u) {
    var m = String(u || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : BASE_URL;
}

function pHost(u) {
    var m = String(u || "").match(/^https?:\/\/(?:www\.)?([^\/:]+)/i);
    return m ? m[1].toLowerCase() : "";
}

function pNorm(u, base) {
    var s = pTrim(u);
    if (!s || /^(about|javascript|data|blob):/i.test(s)) return "";
    if (s.charAt(0) === "?" && base) s = base.split("?")[0] + s;
    else if (s.indexOf("//") === 0) s = "https:" + s;
    else if (!/^https?:\/\//i.test(s)) s = BASE_URL + (s.charAt(0) === "/" ? s : ("/" + s));
    var h = pHost(s);
    var ms = (typeof MIRRORS !== "undefined" && MIRRORS && MIRRORS.length) ? MIRRORS : [BASE_URL];
    for (var i = 0; i < ms.length; i++) {
        if (h && h === pHost(ms[i])) return s.replace(/^https?:\/\/[^\/]+/i, BASE_URL);
    }
    return s;
}

function pFetch(url, ref) {
    var r = fetchWithMirrors(url, { referer: ref || (BASE_URL + "/") });
    return r.ok ? { ok: true, text: r.text } : { ok: false, stop: !!(r.blocked || r.rateLimited), error: r.error };
}

function pB64(str) {
    return base64Decode(String(str || "").replace(/-/g, "+").replace(/_/g, "/"));
}

function pDecUrl(raw, enc) {
    var u = pTrim(raw).replace(/\\\//g, "/").replace(/\\u002f/gi, "/").replace(/&amp;/gi, "&");
    if (!u) return "";
    var n = parseInt(enc, 10);
    if (n === 2 || u.indexOf("aHR0c") === 0) u = pB64(u);
    if (n === 1 || n === 2 || /%3a%2f%2f/i.test(u)) {
        u = u.replace(/%u([0-9A-Fa-f]{4})/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
        try { u = decodeURIComponent(u); } catch (e1) { try { if (typeof unescape === "function") u = unescape(u); } catch (e2) { } }
    }
    u = pTrim(u).replace(/\\\//g, "/");
    return (u.indexOf("http") !== 0 && /:s?ptth$/i.test(u)) ? u.split("").reverse().join("") : u;
}

function pIsStream(u) {
    if (!/^https?:\/\//i.test(u) || /[\s"'<>\\]/.test(u) || u.indexOf("$" + "{") !== -1) return false;
    if (/\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|woff2?|ttf)(\?|#|$)/i.test(u)) return false;
    return /\.(m3u8|mp4)(\?|#|&|$)/i.test(u);
}

function pIsEmbed(u, pg) {
    if (!/^https?:\/\//i.test(u) || u === pg || u === BASE_URL + "/") return false;
    if (/cloudflare|googletagmanager|google-analytics|doubleclick|googlesyndication|adservice|recaptcha|facebook\.|twitter\./i.test(u)) return false;
    return !/\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|json)(\?|#|$)/i.test(u);
}

function extractDataPk(html) {
    var s = String(html || "");
    var m = s.match(/id=["']player-frame["'][^>]*\bdata-pk=["']([A-Za-z0-9_-]{8,})["']/i) ||
        s.match(/\bdata-pk=["']([A-Za-z0-9_-]{8,})["'][^>]*id=["']player-frame["']/i) ||
        s.match(/\bdata-pk=["']([A-Za-z0-9_-]{8,})["']/i);
    return m ? pTrim(m[1]) : "";
}

function pExtractMedia(html, pageUrl) {
    var out = { streams: [], embeds: [], from: "" }, seen = {};
    function pushS(u) { if (pIsStream(u) && !seen["s|" + u]) { seen["s|" + u] = true; out.streams.push(u); } }
    function pushE(u) { if (pIsEmbed(u, pageUrl) && !seen["e|" + u]) { seen["e|" + u] = true; out.embeds.push(u); } }
    var p = extractPlayerAaaa(html);
    if (p) {
        out.from = pTrim(p.from);
        var pu = p.url ? pNorm(p.url, pageUrl) : "";
        if (pIsStream(pu)) pushS(pu);
        else if (pIsEmbed(pu, pageUrl)) pushE(pu);
        if (out.streams.length > 0 || out.embeds.length > 0) return out;
    }
    var stripped = String(html || "").replace(/"url_next"\s*:\s*"[^"]*"/gi, "");
    var flat = stripped.replace(/\\\//g, "/").replace(/\\u002f/gi, "/");
    var sm = flat.match(/https?:\/\/[^"'\s<>\\]+\.(?:m3u8|mp4)(?:\?[^"'\s<>\\]*)?/gi) || [];
    for (var i = 0; i < sm.length && out.streams.length < 4; i++) pushS(sm[i].replace(/&amp;/gi, "&"));
    var pe = stripped.match(/https?%3a%2f%2f[^"'\s<>\\]+\.(?:m3u8|mp4)[^"'\s<>\\]*/gi) || [];
    for (var q = 0; q < pe.length && out.streams.length < 4; q++) pushS(pDecUrl(pe[q], 1));
    var bm = stripped.match(/aHR0c[A-Za-z0-9+\/_=-]{16,}/g) || [];
    for (var j = 0; j < bm.length && out.streams.length < 4; j++) pushS(pDecUrl(bm[j], 2));
    return out;
}
