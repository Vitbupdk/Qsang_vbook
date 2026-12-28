// chap.js — doc noi dung mot chuong cua Truyen Full (truyenfull.live).
// Noi dung chuong nam trong #chapter-c (SSR day du trong HTML).
// Tieu de chuong trong a.chapter-title (fallback h2, h1).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('cleanHtml.js');

var CHAP_FALLBACK_SELECTORS = [
    ".chapter-c",
    "#chapter-content",
    ".chapter-content",
    "#content",
    "article",
    "main"
];

function getPage(url) {
    var i = 0;
    for (i = 0; i < 3; i++) {
        try {
            var res = fetch(url, { headers: defaultHeaders(BASE_URL + "/") });
            if (res && res.ok) return res;
            var status = res ? res.status : 0;
            console.log("chap HTTP " + status + " lan " + (i + 1) + ": " + url);
            if (status === 429) {
                var wait = 1000 * (i + 1);
                try {
                    var ra = res.headers["Retry-After"] || res.headers["retry-after"];
                    var sec = parseInt(String(ra), 10);
                    if (!isNaN(sec) && sec > 0) wait = sec * 1000;
                } catch (e2) {
                }
                if (wait > 30000) wait = 30000;
                try { sleep(wait); } catch (e3) {}
                continue;
            }
        } catch (e) {
            console.log("chap fetch loi lan " + (i + 1) + ": " + e);
        }
        try { sleep(500 * (i + 1)); } catch (e4) {}
    }
    return null;
}

function isJunk(line) {
    if (/^Đọc truyện full tại/i.test(line)) return true;
    if (/(truyenfull\.(live|link)|etruyen\.io)/i.test(line) && line.length < 80) return true;
    if (/^Chương trước$/i.test(line)) return true;
    if (/^Chương sau$/i.test(line)) return true;
    if (/^Bạn đang đọc truyện trên/i.test(line)) return true;
    if (/^Báo lỗi chương$/i.test(line)) return true;
    if (/^Quảng cáo$/i.test(line)) return true;
    return false;
}

function cleanLine(line) {
    var i = 0;
    for (i = 0; i < 3; i++) {
        line = line.replace(/&(?:amp;)*#?[a-z0-9]+;/gi, " ");
    }
    return line.replace(/^[\s\u3000\u2000-\u200B\uFEFF]+|[\s\u3000\u2000-\u200B\uFEFF]+$/g, "");
}

function toLines(fragment) {
    var s = String(fragment)
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<a[\s>][\s\S]*?<\/a>/gi, "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n")
        .replace(/<[^>]+>/g, "");
    var out = [];
    var parts = s.split(/\r?\n/);
    var i = 0;
    for (i = 0; i < parts.length; i++) {
        var line = cleanLine(parts[i]);
        if (!line || isJunk(line)) continue;
        out.push(line);
    }
    return out;
}

function linesFromSelector(doc, selector) {
    try {
        var els = doc.select(selector);
        if (els.isEmpty()) return [];
        var el = els.first();
        el.select("script, style, ins, iframe, noscript, div[id^='ads-'], .ads-responsive, .ads-holder").remove();
        return toLines(String(el.html()));
    } catch (e) {
        console.log("selector " + selector + " loi: " + e);
        return [];
    }
}

function fromSelectors(doc) {
    var lines = linesFromSelector(doc, "#chapter-c");
    if (lines.length > 0) return lines;
    var i = 0;
    for (i = 0; i < CHAP_FALLBACK_SELECTORS.length; i++) {
        var fb = linesFromSelector(doc, CHAP_FALLBACK_SELECTORS[i]);
        if (fb.length > 0 && fb.join("").length > 200) return fb;
    }
    return [];
}

function chapterTitle(doc) {
    var sels = ["a.chapter-title", "h2", "h1"];
    var i = 0;
    for (i = 0; i < sels.length; i++) {
        var els = doc.select(sels[i]);
        if (!els.isEmpty()) {
            var t = cleanText(els.first().text());
            if (t) return t;
        }
    }
    return "";
}

function execute(url) {
    url = normalizeUrl(url);
    var response = getPage(url);
    var doc = null;

    if (!response) {
        var fb = fetchWithFallback(url, MIRROR_LIST);
        if (fb && !fb.browser) {
            response = fb;
        } else if (fb && fb.browser) {
            doc = fb.doc;
        }
    }

    var raw = "";
    if (!doc) {
        if (!response) return Response.error("Không tải được chương (lỗi mạng hoặc bị chặn): " + url);
        raw = String(response.text());
        doc = Html.parse(raw);
    }

    var lines = [];
    try { lines = fromSelectors(doc); } catch (e) { console.log("fromSelectors loi: " + e); }

    var title = "";
    try { title = chapterTitle(doc); } catch (e2) {}
    if (lines.length > 0 && title && lines[0] === title) lines.shift();

    if (lines.length === 0) {
        return Response.error("Không đọc được nội dung chương (html " + raw.length + " ký tự): " + url);
    }
    console.log("chap dong: " + lines.length + " | tieu de: " + title);

    return Response.success(cleanHtml(lines.join("<br>")), title);
}
