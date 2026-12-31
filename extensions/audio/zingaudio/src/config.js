// config.js — cau hinh va parser dung chung cho Zing Audio (clean-room MIT).
// Tuong thich Rhino ES5: chi dung var/function, khong goi load() ben trong file nay.

var BASE_URL = "https://zingaudio.org";
try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (eDomain) { }

var MIRROR_LIST = [];
try {
    if (MIRRORS) {
        var parts = String(MIRRORS).split(",");
        for (var mi = 0; mi < parts.length; mi++) {
            var mu = parts[mi].replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (mu && mu !== BASE_URL) MIRROR_LIST.push(mu);
        }
    }
} catch (eMirrors) { }

function normalizeUrl(url) {
    var s = String(url || "");
    if (!s) return "";
    return s.replace(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n?#]+)/i, BASE_URL);
}

function toAbs(href) {
    var s = String(href || "").replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (s.indexOf("//") === 0) return "https:" + s;
    if (s.indexOf("http") === 0) return normalizeUrl(s);
    if (s.indexOf("/") === 0) return BASE_URL + s;
    return BASE_URL + "/" + s;
}

function stripFragment(url) {
    var s = String(url || "");
    var idx = s.indexOf("#");
    return idx !== -1 ? s.slice(0, idx) : s;
}

function extractPartNumber(url) {
    var s = String(url || "");
    var m = s.match(/#part=(\d+)/i);
    return m ? parseInt(m[1], 10) : 0;
}

function zingListenUrl(storyUrl) {
    var clean = stripFragment(normalizeUrl(storyUrl));
    if (!clean) return "";
    if (clean.indexOf("act=ngheaudio") !== -1) return clean;
    var sep = clean.indexOf("?") === -1 ? "?" : "&";
    return clean + sep + "act=ngheaudio&type=tkt";
}

function zingFreshListenUrl(storyUrl) {
    var base = zingListenUrl(storyUrl);
    if (!base) return "";
    return base + "&_=" + Date.now();
}

function parseZingAudioConfig(html) {
    var text = String(html || "");
    var cfg = {
        url: BASE_URL + "/wp-admin/admin-ajax.php",
        postId: "",
        nonce: "",
        totalParts: 0,
        freeParts: 0,
        server: "free",
        isVip: false
    };
    var urlMatch = text.match(/["']?ajax_?url["']?\s*[:=]\s*["']([^"']*admin-ajax\.php[^"']*)["']/i);
    if (urlMatch) cfg.url = urlMatch[1].replace(/\\\//g, "/");
    var pidMatch = text.match(/["']?post_?id["']?\s*[:=]\s*["']?(\d+)["']?/i);
    if (pidMatch) cfg.postId = pidMatch[1];
    var nonceMatch = text.match(/["']?(?:nonce|security|_wpnonce)["']?\s*[:=]\s*["']([a-zA-Z0-9_-]{6,})["']/i);
    if (nonceMatch) cfg.nonce = nonceMatch[1];
    var totalMatch = text.match(/["']?total_?parts?["']?\s*[:=]\s*["']?(\d+)["']?/i);
    if (totalMatch) cfg.totalParts = parseInt(totalMatch[1], 10) || 0;
    var freeMatch = text.match(/["']?free_?parts?["']?\s*[:=]\s*["']?(\d+)["']?/i);
    if (freeMatch) cfg.freeParts = parseInt(freeMatch[1], 10) || 0;
    var srvMatch = text.match(/["']?server["']?\s*[:=]\s*["'](free|vip)["']/i);
    if (srvMatch) cfg.server = srvMatch[1].toLowerCase();
    var vipMatch = text.match(/["']?is_?vip["']?\s*[:=]\s*(true|1)/i);
    if (vipMatch) cfg.isVip = true;
    return cfg;
}

function isPartLocked(cfg, partNum) {
    if (!cfg) return false;
    if (cfg.isVip) return false;
    if (cfg.server === "vip") return true;
    if (cfg.freeParts > 0 && partNum > cfg.freeParts) return true;
    return false;
}

function extractInlineMp3List(html) {
    var text = String(html || "");
    var list = [];
    var seen = {};
    var re = /["']?mp3["']?\s*:\s*["'](https?:[^"']+\.(?:mp3|m4a)[^"']*)["']/gi;
    var m;
    while ((m = re.exec(text)) !== null) {
        var u = m[1].replace(/\\\//g, "/");
        if (!seen[u]) {
            seen[u] = true;
            list.push(u);
        }
    }
    return list;
}

function parseZingCards(doc) {
    var items = [];
    var seen = {};
    var nodes = doc.select(".itemzing, .postvnk, .postvnk_list, .postvnk_list_cat");
    nodes.forEach(function (el) {
        var a = el.select("h2 a, h3 a, .title a, a[href$=\".html\"]").first();
        if (!a) return;
        var href = toAbs(a.attr("href"));
        if (!href || seen[href]) return;
        var name = String(a.text() || a.attr("title") || "").replace(/^\s+|\s+$/g, "");
        if (!name) return;
        seen[href] = true;
        var img = el.select("img").first();
        var cover = "";
        if (img) {
            cover = toAbs(img.attr("data-src") || img.attr("data-lazy-src") || img.attr("src"));
        }
        var desc = String(el.select(".excerpt, .desc, .meta, .author").text() || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        items.push({
            name: name,
            link: href,
            cover: cover,
            description: desc,
            host: BASE_URL
        });
    });
    return items;
}

function buildPagedUrl(basePath, page) {
    var p = parseInt(String(page || "1"), 10);
    if (isNaN(p) || p < 1) p = 1;
    var target = basePath.indexOf("http") === 0 ? normalizeUrl(basePath) : toAbs(basePath);
    if (p <= 1) return target;
    if (target.indexOf("?") !== -1) {
        var parts = target.split("?");
        return parts[0].replace(/\/+$/, "") + "/page/" + p + "/?" + parts[1];
    }
    return target.replace(/\/+$/, "") + "/page/" + p + "/";
}

function hasNextPage(doc, currentPage) {
    if (!doc.select(".next.page-numbers, a.nextpostslink, .pagination .next").isEmpty()) return true;
    var nextPath = "/page/" + (currentPage + 1);
    return !doc.select("a[href*=\"" + nextPath + "\"]").isEmpty();
}
