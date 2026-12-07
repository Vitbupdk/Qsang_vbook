// helper.js — ham dung chung cho WWZY / tyyszy.com (MacCMS JSON API).
// Yeu cau script goi nap file config.js va file rate-limit.js truoc.
// Khong nap them file nao khac o day. Thuan Rhino ES6 (var/function).

var SITE_NAME = "WWZY";
var API_PATH = "/api.php/provide/vod/";
var SUGGEST_PATH = "/index.php/ajax/suggest";
var PARENT_TYPE_IDS = { "1": true, "2": true, "3": true, "4": true, "54": true };
var NSFW_TYPE_IDS = { "55": true };
var ACTIVE_BASE = "";

function trimStr(s) {
    return String(s === undefined || s === null ? "" : s).replace(/^\s+|\s+$/g, "");
}

function currentBase() {
    return ACTIVE_BASE || BASE_URL;
}

function isNsfwCategory(typeId, typeId1, typeName) {
    var t1 = typeId !== undefined && typeId !== null ? String(typeId) : "";
    var t2 = typeId1 !== undefined && typeId1 !== null ? String(typeId1) : "";
    if (NSFW_TYPE_IDS[t1] || NSFW_TYPE_IDS[t2]) return true;
    return !!(typeName && /伦理|福利|色情|情色|成人|里番|三级/i.test(String(typeName)));
}

function candidateBases() {
    var out = [], seen = {}, pool = [];
    if (ACTIVE_BASE) pool.push(ACTIVE_BASE);
    pool.push(BASE_URL);
    var i = 0;
    for (i = 0; i < MIRROR_LIST.length; i++) pool.push(MIRROR_LIST[i]);
    for (i = 0; i < pool.length; i++) {
        var b = trimStr(pool[i]).replace(/\/+$/, "");
        if (b && !seen[b]) { seen[b] = true; out.push(b); }
    }
    return out;
}

function toRelativePath(urlOrPath) {
    var s = trimStr(urlOrPath);
    if (!s) return API_PATH + "?ac=detail";
    if (s.indexOf("/") === 0) return s;
    var m = s.match(/^https?:\/\/[^\/]+(\/.*)$/i);
    return m ? m[1] : ("/" + s);
}

function setQueryParam(url, key, val) {
    var re = new RegExp("([?&])" + key + "=[^&#]*");
    if (re.test(url)) return url.replace(re, "$1" + key + "=" + val);
    return url + (url.indexOf("?") === -1 ? "?" : "&") + key + "=" + val;
}

function fetchApiJson(urlOrPath) {
    var rel = toRelativePath(urlOrPath);
    var bases = candidateBases();
    var lastErr = "";
    for (var i = 0; i < bases.length; i++) {
        var base = bases[i];
        var fullUrl = base + rel;
        var host = pacedHostOf(fullUrl);
        var r = pacedFetch(fullUrl, {
            headers: { "Accept": "application/json, text/plain, */*" },
            referer: base + "/",
            minDelayMs: 300,
            maxDelayMs: 700,
            maxRetries: 3
        });
        if (!r) { lastErr = "Không kết nối được tới " + base + "."; continue; }
        if (r.error === "cooldown" || r.status === 405 || r.status === 429) {
            lastErr = rateLimitErrorMessage(SITE_NAME, host, r.cooldownRemainingMs);
            continue;
        }
        if (!r.ok || !r.res) {
            lastErr = "Không tải được dữ liệu từ " + base + (r.status ? " (HTTP " + r.status + ")" : "") + ".";
            continue;
        }
        var raw = "";
        try { raw = r.res.text(); } catch (e1) { lastErr = "Lỗi đọc phản hồi từ " + base + "."; continue; }
        raw = String(raw || "").replace(/^\uFEFF/, "").replace(/^\s+|\s+$/g, "");
        if (raw === "暂不支持搜索") return { ok: false, error: "API nguồn không hỗ trợ tìm kiếm trực tiếp." };
        if (raw.indexOf("{") !== 0) { lastErr = "Phản hồi từ " + base + " không phải JSON hợp lệ."; continue; }
        var parsed = null;
        try { parsed = JSON.parse(raw); } catch (e2) { lastErr = "Lỗi phân tích JSON từ " + base + "."; continue; }
        if (!parsed || typeof parsed !== "object") { lastErr = "Dữ liệu JSON rỗng từ " + base + "."; continue; }
        ACTIVE_BASE = base;
        return { ok: true, data: parsed, base: base };
    }
    return { ok: false, error: lastErr || "Không tải được dữ liệu từ máy chủ WWZY." };
}

function normalizeCover(u) {
    var s = trimStr(u).replace(/\\\//g, "/");
    if (!s) return "";
    if (s.indexOf("http://") === 0 || s.indexOf("https://") === 0) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    return currentBase() + (s.charAt(0) === "/" ? s : ("/" + s));
}

function detailUrlForId(id) {
    return currentBase() + "/index.php/vod/detail/id/" + String(id) + ".html";
}

function extractVodId(url) {
    var s = String(url || "");
    var m = s.match(/\/(?:detail|play)\/id\/(\d+)/i) || s.match(/[?&]ids?=(\d+)/i) || s.match(/^\s*(\d+)\s*$/);
    return m ? m[1] : "";
}

function fetchVodById(id) {
    var r = fetchApiJson(API_PATH + "?ac=detail&ids=" + encodeURIComponent(String(id)));
    if (!r.ok) return { ok: false, error: r.error };
    var d = r.data;
    if (d.code !== undefined && parseInt(d.code, 10) !== 1) {
        return { ok: false, error: "API trả lỗi: " + (d.msg || "không rõ") };
    }
    if (!d.list || typeof d.list.length !== "number" || d.list.length === 0) {
        return { ok: false, error: "Không tìm thấy phim có mã " + id + "." };
    }
    return { ok: true, vod: d.list[0] };
}

function listVodItems(json) {
    var out = { items: [], next: "", rawCount: 0 };
    if (!json || !json.list || typeof json.list.length !== "number") return out;
    var arr = json.list, seen = {}, base = currentBase();
    out.rawCount = arr.length;
    for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || !it.vod_id || isNsfwCategory(it.type_id, it.type_id_1, it.type_name)) continue;
        var link = detailUrlForId(it.vod_id);
        if (seen[link]) continue;
        seen[link] = true;
        var meta = [];
        if (trimStr(it.type_name)) meta.push(trimStr(it.type_name));
        if (trimStr(it.vod_year)) meta.push(trimStr(it.vod_year));
        if (trimStr(it.vod_area)) meta.push(trimStr(it.vod_area));
        out.items.push({
            name: trimStr(it.vod_name) || ("ID " + it.vod_id),
            cover: normalizeCover(it.vod_pic),
            link: link,
            description: meta.join(" | ") || trimStr(it.vod_sub),
            tag: trimStr(it.vod_remarks),
            host: base
        });
    }
    var cur = parseInt(json.page, 10), total = parseInt(json.pagecount, 10);
    if (!isNaN(cur) && !isNaN(total) && cur < total) out.next = String(cur + 1);
    return out;
}

function listSuggestItems(json, reqPage) {
    var out = { items: [], next: "" };
    if (reqPage > 1 || !json || !json.list || typeof json.list.length !== "number") return out;
    var arr = json.list, seen = {}, base = currentBase();
    for (var i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || !it.id) continue;
        var link = detailUrlForId(it.id);
        if (seen[link]) continue;
        seen[link] = true;
        out.items.push({
            name: trimStr(it.name) || ("ID " + it.id),
            cover: normalizeCover(it.pic),
            link: link,
            description: "",
            tag: "",
            host: base
        });
    }
    return out;
}

function parsePlaySources(vod) {
    var sources = [];
    if (!vod) return sources;
    var urlRaw = trimStr(vod.vod_play_url);
    if (!urlRaw) return sources;
    var sep = "$$$";
    var note = trimStr(vod.vod_play_note);
    if (note && note !== "$$$" && /^[\$\|@~]{2,}$/.test(note) && urlRaw.indexOf(note) !== -1) sep = note;
    var fromRaw = trimStr(vod.vod_play_from);
    var fromParts = fromRaw ? fromRaw.split(sep) : [];
    var urlParts = urlRaw.split(sep);
    for (var s = 0; s < urlParts.length; s++) {
        var groupStr = trimStr(urlParts[s]);
        if (!groupStr) continue;
        var serverName = trimStr(fromParts[s]) || ("Server " + (s + 1));
        var segs = groupStr.split("#"), eps = [];
        for (var j = 0; j < segs.length; j++) {
            var seg = trimStr(segs[j]);
            if (!seg) continue;
            var d1 = seg.indexOf("$"), epName = "", epUrl = seg;
            if (d1 !== -1) {
                epName = trimStr(seg.substring(0, d1));
                var rest = trimStr(seg.substring(d1 + 1));
                var d2 = rest.indexOf("$");
                epUrl = d2 !== -1 ? trimStr(rest.substring(0, d2)) : rest;
            }
            epUrl = epUrl.replace(/\\\//g, "/");
            if (epUrl.indexOf("//") === 0) epUrl = "https:" + epUrl;
            if (!/^https?:\/\//i.test(epUrl)) continue;
            eps.push({ name: epName || ("第" + (eps.length + 1) + "集"), url: epUrl });
        }
        if (eps.length > 0) sources.push({ name: serverName, episodes: eps });
    }
    return sources;
}
