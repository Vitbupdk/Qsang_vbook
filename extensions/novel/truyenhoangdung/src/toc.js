// toc.js — Danh sach chuong Truyen Hoang Dung (truyenhoangdung.xyz).
//
// Site chuyen muc luc sang mang JS inline `var allChapters = [...]`
// (render phia client vao #chap-list-container, 60 chuong/trang; moi
// nhat len truoc, moi muc gom {s, t, d, k} voi k===1 la chuong VIP).
// Trich mang JSON bang quet ngoac an toan (khong regex backtracking tren
// truyen 3.800+ chuong), giu fallback DOM #chuong .list-chap neu site
// tra lai SSR. Dao nguoc de chuong 1 len truoc, dedupe theo URL.
// execute(url) — url la URL trang chi tiet.
load("config.js");
load("rate-limit.js");

function extractJsonArrayAfter(text, marker) {
    var pos = text.indexOf(marker);
    if (pos < 0) return "";
    var start = text.indexOf("[", pos + marker.length);
    if (start < 0) return "";
    var depth = 0;
    var inStr = false;
    var escaped = false;
    for (var i = start; i < text.length; i++) {
        var ch = text.charAt(i);
        if (inStr) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === "\"") {
                inStr = false;
            }
        } else {
            if (ch === "\"") {
                inStr = true;
            } else if (ch === "[") {
                depth++;
            } else if (ch === "]") {
                depth--;
                if (depth === 0) return text.substring(start, i + 1);
            }
        }
    }
    return "";
}

function parseSlugFromUrl(url) {
    var m = String(url || "").match(/\/truyen\/([0-9a-zA-Z_-]+)\.html/i);
    return m ? m[1] : "";
}

function parseChaptersFromScripts(doc, tocUrl) {
    var scripts = doc.select("script");
    var scriptText = "";
    for (var i = 0; i < scripts.size(); i++) {
        var s = scripts.get(i);
        var txt = "";
        try {
            txt = s.html() || "";
        } catch (e1) {
            txt = "";
        }
        if (txt.indexOf("allChapters") >= 0) {
            scriptText = txt;
            break;
        }
    }
    if (!scriptText) return [];

    var jsonStr = extractJsonArrayAfter(scriptText, "allChapters");
    if (!jsonStr) return [];

    var arr = null;
    try {
        arr = JSON.parse(jsonStr);
    } catch (e2) {
        return [];
    }
    if (!arr || !arr.length) return [];

    var slugMatch = scriptText.match(/var\s+slug\s*=\s*['"]([^'"]+)['"]/);
    var slug = slugMatch ? slugMatch[1] : parseSlugFromUrl(tocUrl);
    if (!slug) return [];

    var baseMatch = scriptText.match(/var\s+baseUrl\s*=\s*['"]([^'"]+)['"]/);
    var basePath = baseMatch ? baseMatch[1] : "/";
    if (basePath.charAt(basePath.length - 1) !== "/") basePath += "/";

    var chapters = [];
    var seen = {};
    for (var j = arr.length - 1; j >= 0; j--) {
        var item = arr[j];
        if (!item || item.s === undefined || item.s === null) continue;
        var num = String(item.s).trim();
        if (!num) continue;
        var chapUrl = normalizeUrl(basePath + slug + "/chuong-" + num + "/");
        if (!chapUrl || seen[chapUrl]) continue;
        seen[chapUrl] = true;

        var title = cleanText(item.t || "");
        var name = title ? ("Chương " + num + ": " + title) : ("Chương " + num);
        var entry = { name: name, url: chapUrl };
        if (item.k === 1 || item.k === "1" || item.k === true) {
            entry.pay = true;
        }
        chapters.push(entry);
    }
    return chapters;
}

function parseChaptersFromDom(doc) {
    var rows = doc.select("#chuong .list-chap a[href*=\"/chuong-\"]");
    var chapters = [];
    var seen = {};
    for (var i = rows.size() - 1; i >= 0; i--) {
        var el = rows.get(i);
        var href = el.attr("href") || "";
        if (!href || seen[href]) continue;
        var name = cleanText(el.text());
        var spanEl = selFirst(el, "span");
        if (spanEl) {
            var spanText = cleanText(spanEl.text());
            if (spanText && name.length > spanText.length && name.substring(name.length - spanText.length) === spanText) {
                name = cleanText(name.substring(0, name.length - spanText.length));
            }
        }
        if (!name) continue;
        seen[href] = true;
        chapters.push({ name: name, url: normalizeUrl(href) });
    }
    return chapters;
}

function execute(url) {
    var tocUrl = normalizeUrl(url);
    if (!tocUrl) return Response.error("Link mục lục không hợp lệ.");
    var r = thdFetchDoc(tocUrl);
    if (r.error) return Response.error(r.error);
    var doc = r.doc;

    var chapters = parseChaptersFromScripts(doc, tocUrl);
    if (chapters.length === 0) {
        chapters = parseChaptersFromDom(doc);
    }
    if (chapters.length === 0) return Response.error("Không đọc được danh sách chương: " + tocUrl);
    return Response.success(chapters);
}
