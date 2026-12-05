// helper.js - helper dung chung gon nhe cho Project Gutenberg (Rhino ES6).
// Nap sau config.js, config-helpers.js, fetch-helpers.js o script goi.
function pgTrim(s) { return String(s || "").replace(/[\s\u00A0]+/g, " ").replace(/^\s+|\s+$/g, ""); }
function pgEscapeHtml(s) { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function pgStripTags(s) { return pgTrim(String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ")); }
function pgStripHash(url) { return String(url || "").replace(/([?#&])pgchap=\d+&?/, "$1").replace(/[?#&]$/, "").replace(/#.*$/, ""); }
function pgExtractId(url) {
    var s = String(url || "");
    var m = s.match(/\/ebooks\/(\d+)/) || s.match(/\/(?:cache\/epub|files)\/(\d+)/);
    return m ? m[1] : "";
}
function pgGetChapIndex(url) {
    var m = String(url || "").match(/[?#&]pgchap=(\d+)/);
    var n = m ? parseInt(m[1], 10) : 0;
    return isNaN(n) || n < 0 ? 0 : n;
}
function pgMapNames(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) out.push({ name: arr[i].name });
    return out;
}
function pgEach(els, fn) {
    if (!els) return;
    if (typeof els.forEach === "function") { els.forEach(fn); return; }
    if (typeof els.size === "function" && typeof els.get === "function") {
        var n = Number(els.size());
        for (var i = 0; i < n; i++) { var it = els.get(i); if (it) fn(it, i); }
    }
}
function pgCount(els) {
    if (!els) return 0;
    if (typeof els.size === "function") return Number(els.size());
    if (typeof els.length === "number") return els.length;
    var c = 0;
    if (typeof els.forEach === "function") els.forEach(function () { c++; });
    return c;
}
function pgRemoveAll(node, sel) {
    if (!node) return;
    try {
        var els = node.select(sel);
        if (!els || pgCount(els) === 0) return;
        if (typeof els.remove === "function") els.remove();
        else pgEach(els, function (el) { try { el.remove(); } catch (e2) {} });
    } catch (e) {}
}
function pgFetchText(url) {
    var status = 0;
    for (var i = 0; i < 3; i++) {
        var res = null;
        try { res = fetch(url); } catch (e) { res = null; }
        if (res && res.ok) {
            var txt = "";
            try { txt = String(res.text() || ""); } catch (e0) { txt = ""; }
            return { ok: true, status: res.status, blocked: false, text: txt };
        }
        status = res ? res.status : 0;
        if (status === 405 || status === 429) {
            if (i < 2) {
                try { sleep(1500 * (i + 1) + Math.floor(Math.random() * 500)); } catch (e2) {}
                continue;
            }
            return { ok: false, status: status, blocked: true, text: "" };
        }
        if ((status === 503 || status === 502 || status === 500 || status === 0) && i < 2) {
            try { sleep(800 * (i + 1) + Math.floor(Math.random() * 400)); } catch (e3) {}
            continue;
        }
        break;
    }
    if (typeof MIRROR_LIST !== "undefined" && MIRROR_LIST && MIRROR_LIST.length > 0) {
        try {
            var fb = fetchWithFallback(url, MIRROR_LIST);
            if (fb && !fb.browser && fb.ok) {
                return { ok: true, status: fb.status, blocked: false, text: String(fb.text() || "") };
            }
        } catch (e4) {}
    }
    return { ok: false, status: status, blocked: false, text: "" };
}
function pgErr(label, r, url) {
    if (r && r.blocked) return label + " (đang tạm chặn HTTP " + r.status + ", thử lại sau vài phút): " + url;
    return label + " (HTTP " + (r ? r.status : 0) + "): " + url;
}
function pgBuildPagedUrl(input, page) {
    var target = normalizeUrl(absUrl(input || "/ebooks/search/?sort_order=downloads"));
    var start = parseInt(String(page || "1"), 10);
    if (isNaN(start) || start < 1) start = 1;
    if (target.indexOf("/browse/scores/top") !== -1 || start <= 1) return target;
    target = target.replace(/([?&])start_index=\d+&?/, "$1").replace(/[?&]$/, "");
    return target + (target.indexOf("?") === -1 ? "?" : "&") + "start_index=" + start;
}
function pgParseBookList(doc) {
    var list = [], seen = {};
    pgEach(doc.select("li.booklink"), function (el) {
        var a = el.select("a.link").first() || el.select("a[href^=\"/ebooks/\"]").first();
        if (!a) return;
        var m = String(a.attr("href") || "").match(/\/ebooks\/(\d+)\/?$/);
        if (!m || seen[m[1]]) return;
        seen[m[1]] = true;
        var titleEl = el.select(".title").first();
        var name = pgTrim(titleEl ? titleEl.text() : a.text());
        if (!name) return;
        var sub = pgTrim(el.select(".subtitle").text());
        var extra = pgTrim(el.select(".extra").text());
        var desc = sub && extra ? sub + " - " + extra : (sub || extra);
        var img = el.select("img.cover-thumb").first();
        var src = img ? String(img.attr("src") || "").replace(".cover.small.jpg", ".cover.medium.jpg") : "";
        list.push({ name: name, link: BASE_URL + "/ebooks/" + m[1], cover: src ? absUrl(src) : "", description: desc, host: BASE_URL });
    });
    if (list.length > 0) return list;
    pgEach(doc.select("#content ol li a[href^=\"/ebooks/\"], .page_content ol li a[href^=\"/ebooks/\"]"), function (a) {
        var m = String(a.attr("href") || "").match(/\/ebooks\/(\d+)\/?$/);
        if (!m || seen[m[1]]) return;
        seen[m[1]] = true;
        var raw = pgTrim(a.text());
        if (!raw) return;
        var cm = raw.match(/^(.*?)\s*\((\d+)\)\s*$/);
        var name = cm ? pgTrim(cm[1]) : raw;
        var cover = BASE_URL + "/cache/epub/" + m[1] + "/pg" + m[1] + ".cover.medium.jpg";
        list.push({ name: name, link: BASE_URL + "/ebooks/" + m[1], cover: cover, description: cm ? cm[2] + " downloads" : "", host: BASE_URL });
    });
    return list;
}
function pgNextPage(url, doc, page, count) {
    if (url.indexOf("/browse/scores/top") !== -1) return "";
    var start = parseInt(String(page || "1"), 10);
    if (isNaN(start) || start < 1) start = 1;
    if (count >= 25 || (count >= 15 && pgCount(doc.select("link[rel=\"next\"]")) > 0)) return String(start + 25);
    return "";
}
function pgLoadBookHtml(bookId) {
    var urls = [BASE_URL + "/ebooks/" + bookId + ".html.images", BASE_URL + "/ebooks/" + bookId + ".html.noimages"];
    var last = null;
    for (var i = 0; i < urls.length; i++) {
        var r = pgFetchText(urls[i]);
        if (r.ok && r.text.length > 200) return { ok: true, isText: false, text: r.text, status: r.status, blocked: false };
        last = r;
        if (r.blocked) return last;
    }
    var txt = pgFetchText(BASE_URL + "/ebooks/" + bookId + ".txt.utf-8");
    if (txt.ok && txt.text.length > 200) return { ok: true, isText: true, text: txt.text, status: txt.status, blocked: false };
    return last || txt;
}
function pgIsTocTitle(title, linkCount) {
    if (/^(the )?project gutenberg ebook|^the full project gutenberg license/i.test(title)) return true;
    return /^(table of )?contents$|^illustrations$|^list of illustrations$/i.test(title) && linkCount >= 3;
}
function pgCleanChapterHtml(html, bookId) {
    var imgBase = BASE_URL + "/cache/epub/" + bookId + "/";
    return String(html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<\/?a\b[^>]*>/gi, "")
        .replace(/^(?:\s*<\/(?:div|section|header)>)+/i, "")
        .replace(/(?:<(?:div|section|header)\b[^>]*>\s*)+$/i, "")
        .replace(/(<img\b[^>]*?\bsrc=["'])(?!https?:\/\/|data:|\/)([^"']+)(["'])/gi, "$1" + imgBase + "$2$3")
        .replace(/(<img\b[^>]*?\bsrc=["'])(\/[^"']+)(["'])/gi, "$1" + BASE_URL + "$2$3")
        .replace(/^\s+|\s+$/g, "");
}
function pgSplitTextChunks(raw, targetIdx) {
    var s = String(raw || "");
    var st = s.search(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\r\n]*/i);
    if (st !== -1) { var nl = s.indexOf("\n", st); if (nl !== -1) s = s.substring(nl + 1); }
    var en = s.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
    if (en !== -1) s = s.substring(0, en);
    var paras = s.split(/\r?\n\s*\r?\n/), chunks = [], buf = [], curLen = 0, i = 0;
    for (i = 0; i < paras.length; i++) {
        var p = pgTrim(paras[i]);
        if (!p) continue;
        buf.push("<p>" + pgEscapeHtml(p) + "</p>");
        curLen += p.length;
        if (curLen >= 12000) { chunks.push(buf.join("\n")); buf = []; curLen = 0; }
    }
    if (buf.length > 0) chunks.push(buf.join("\n"));
    if (targetIdx >= 0) return targetIdx < chunks.length ? { name: chunks.length === 1 ? "Full Text" : "Part " + (targetIdx + 1), html: chunks[targetIdx] } : null;
    var out = [];
    for (i = 0; i < chunks.length; i++) out.push({ name: chunks.length === 1 ? "Full Text" : "Part " + (i + 1) });
    return out;
}
function pgSplitByHeading(html, useH3) {
    var re = useH3 ? /<h3\b[^>]*>([\s\S]*?)<\/h3>/gi : /<h2\b[^>]*>([\s\S]*?)<\/h2>/gi;
    var matches = [], m = null, i = 0;
    while ((m = re.exec(html)) !== null) {
        var name = m[1].indexOf("&") !== -1 ? pgTrim(Html.parse(m[1]).text()) : pgStripTags(m[1]);
        if (name && name.length <= 180) matches.push({ name: name, start: m.index, end: m.index + m[0].length });
    }
    if (matches.length < 2) return [];
    var groups = [], strong = 0;
    for (i = 0; i < matches.length; i++) {
        var seg = html.substring(matches[i].end, i + 1 < matches.length ? matches[i + 1].start : html.length);
        var plainLen = pgStripTags(seg).length;
        if (plainLen < 40) continue;
        var links = (seg.match(/<a\b[^>]*\bhref=["']#/gi) || []).length;
        if (pgIsTocTitle(matches[i].name, links)) continue;
        if (plainLen >= 200) strong++;
        groups.push({ name: matches[i].name, html: seg });
    }
    return strong >= 1 ? groups : [];
}
function pgExtractChapters(raw, isText, bookId, targetIdx) {
    if (isText) return pgSplitTextChunks(raw, targetIdx);
    var doc = Html.parse(raw);
    pgRemoveAll(doc, "#pg-header, #pg-footer, .pg-boilerplate, script, style, .pagenum");
    var body = doc.select("body").first() || doc;
    var totalLen = pgTrim(body.text()).length;
    var cands = [], strong = 0, sumLen = 0;
    pgEach(body.select("div.chapter, section.chapter"), function (el) {
        if (pgCount(el.select("div.chapter, section.chapter")) > 1) return;
        var h = el.select("h1, h2, h3, h4").first();
        var title = h ? pgTrim(h.text()) : "";
        var tLen = pgTrim(el.text()).length;
        var bLen = tLen - title.length;
        if (bLen < 40 || pgIsTocTitle(title, pgCount(el.select("a[href^=\"#\"]")))) return;
        if (bLen >= 120) strong++;
        sumLen += tLen;
        cands.push({ el: el, h: h, hasTitle: !!title, name: title || ("Chapter " + (cands.length + 1)) });
    });
    if (cands.length >= 2 && strong >= 2 && sumLen >= totalLen * 0.25) {
        if (targetIdx < 0) return pgMapNames(cands);
        if (targetIdx >= cands.length) return null;
        var pick = cands[targetIdx];
        if (pick.h && pick.hasTitle) { try { pick.h.remove(); } catch (e2) {} }
        return { name: pick.name, html: pgCleanChapterHtml(pick.el.html(), bookId) };
    }
    var bodyHtml = String(body.html() || "");
    var parts = pgSplitByHeading(bodyHtml, false);
    if (parts.length < 2) parts = pgSplitByHeading(bodyHtml, true);
    if (parts.length >= 2) {
        if (targetIdx < 0) return pgMapNames(parts);
        return targetIdx < parts.length ? { name: parts[targetIdx].name, html: pgCleanChapterHtml(parts[targetIdx].html, bookId) } : null;
    }
    var pChunks = [], pBuf = [], pLen = 0;
    pgEach(body.select("p, pre"), function (p) {
        var pt = pgTrim(p.text());
        if (!pt) return;
        if (targetIdx >= 0) pBuf.push("<p>" + String(p.html() || "") + "</p>");
        pLen += pt.length;
        if (pLen >= 12000) { pChunks.push(targetIdx >= 0 ? pBuf.join("\n") : ""); pBuf = []; pLen = 0; }
    });
    if (pLen > 0) pChunks.push(targetIdx >= 0 ? pBuf.join("\n") : "");
    if (pChunks.length === 0) return pgSplitTextChunks(body.text(), targetIdx);
    var soloName = pgTrim(String(doc.select("title").text() || "").replace(/\s*\|\s*Project Gutenberg.*$/i, "")) || "Full Text";
    if (targetIdx >= 0) return targetIdx < pChunks.length ? { name: pChunks.length === 1 ? soloName : "Part " + (targetIdx + 1), html: pgCleanChapterHtml(pChunks[targetIdx], bookId) } : null;
    var out3 = [];
    for (var i = 0; i < pChunks.length; i++) out3.push({ name: pChunks.length === 1 ? soloName : "Part " + (i + 1) });
    return out3;
}
