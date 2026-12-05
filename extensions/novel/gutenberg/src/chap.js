// chap.js - doc noi dung chuong tu ban HTML/TXT cua Project Gutenberg.
load('config.js');
load('rate-limit.js');
load('helper.js');

function renderChapterItem(item, baseDir) {
    if (!item) return "";
    var raw = "";
    if (item.el) {
        safeRemove(item.el.select("script, style, noscript, iframe, form, .pagenum"));
        raw = String(item.el.html());
    } else if (item.html) {
        raw = String(item.html);
    }
    return raw
        .replace(/<(script|style|noscript|iframe|form)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi, "")
        .replace(/<(span|a)[^>]*class=["'][^"']*pagenum[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "")
        .replace(/(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi, function (all, pre, q, src) {
            if (!src || src.indexOf("data:") === 0) return all;
            return pre + q + absUrl(src, baseDir) + q;
        })
        .replace(/\r/g, "");
}

function execute(url) {
    var raw = String(url || "");
    var hIdx = raw.indexOf("#");
    var basePart = hIdx !== -1 ? raw.substring(0, hIdx) : raw;
    var frag = hIdx !== -1 ? raw.substring(hIdx + 1) : "";
    var m = frag.match(/pg=([a-z0-9]+):(\d+)/i);
    var mode = m ? m[1].toLowerCase() : "";
    var idx = m ? parseInt(m[2], 10) : 0;
    if (isNaN(idx) || idx < 0) idx = 0;

    var fetchUrl = normalizeUrl(basePart);
    var id = extractBookId(fetchUrl);
    if (!fetchUrl) return Response.error("URL chương không hợp lệ: " + url);

    if (mode === "txt" || /\.txt(\.utf-8)?$/i.test(fetchUrl)) {
        var rt = fetchPaced(fetchUrl, true);
        if (!rt.ok) return Response.error(rt.error);
        var parts = extractTxtChapters(rt.text);
        if (idx >= parts.length) {
            return Response.error("Không tìm thấy phần " + (idx + 1) + " của sách: " + fetchUrl);
        }
        return Response.success(parts[idx].html, parts[idx].name);
    }

    if (id && /\/ebooks\/\d+\/?$/i.test(fetchUrl)) {
        fetchUrl = stripSlash(BASE_URL) + "/ebooks/" + id + ".html.images";
    }

    var r = fetchPaced(fetchUrl, false);
    if (!r.ok) return Response.error(r.error);

    var parsed = extractHtmlChapters(r.doc);
    if (idx >= parsed.items.length) {
        return Response.error("Không tìm thấy chương " + (idx + 1) + " của sách: " + fetchUrl);
    }

    var baseDir = id ? (stripSlash(BASE_URL) + "/cache/epub/" + id + "/") : (stripSlash(BASE_URL) + "/");
    var item = parsed.items[idx];
    var html = renderChapterItem(item, baseDir);
    if (!html || !stripTags(html)) {
        return Response.error("Nội dung chương trống: " + url);
    }
    return Response.success(html, item.name);
}
