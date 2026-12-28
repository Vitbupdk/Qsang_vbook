// config.js — cau hinh goc va parser dung chung cua extension Web Truyen Dich (Astro SSR).
// Khong set User-Agent co dinh (quy tac 6.10). Khong khai bao var Response.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://webtruyendich.com";

try {
    if (typeof DOMAIN !== "undefined" && DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

var BASE_ORIGIN = String(BASE_URL || "").replace(/\/+$/, "");

function safeFirst(elements) {
    try {
        if (elements && typeof elements.size === "function" && elements.size() > 0) {
            return elements.first();
        }
    } catch (e) {
    }
    return null;
}

function normalizeUrl(url) {
    if (!url) return "";
    url = String(url).trim();
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) {
        return url.replace(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n?]+)/img, BASE_ORIGIN);
    }
    if (url.charAt(0) === "/") return BASE_ORIGIN + url;
    return BASE_ORIGIN + "/" + url;
}

function toAbs(url) {
    if (!url) return "";
    url = String(url).trim();
    if (!url) return "";
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
    if (url.indexOf("//") === 0) return "https:" + url;
    return BASE_ORIGIN + (url.indexOf("/") === 0 ? "" : "/") + url;
}

function normalizeCoverUrl(cover) {
    if (!cover) return "";
    cover = toAbs(cover);
    return cover;
}

function cleanText(text) {
    if (!text) return "";
    return String(text).replace(/\s+/g, " ").trim();
}

function decodeHtmlAttr(s) {
    return String(s || "")
        .replace(/&quot;/g, "\"")
        .replace(/&#34;/g, "\"")
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
}

function fetchPage(url, options) {
    if (!options) options = {};
    try {
        if (typeof rateLimitDelay === "function") {
            rateLimitDelay(BASE_ORIGIN, 500, 1500);
        }
    } catch (e) {
    }
    var headers = {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8",
        "Referer": BASE_ORIGIN + "/"
    };
    if (options.headers) {
        for (var key in options.headers) {
            headers[key] = options.headers[key];
        }
    }
    options.headers = headers;
    return fetch(url, options);
}

function toBook(item) {
    if (!item) return null;
    var title = String(item.title || item.name || item.novel_title || "").trim();
    if (title) title = title.replace(/^Bìa truyện\s+/i, "").trim();

    var slug = String(item.url || item.slug || item.novel_slug || "").trim();
    var link = slug.indexOf("http") === 0 ? slug : (BASE_ORIGIN + "/truyen/" + slug);
    var cover = normalizeCoverUrl(item.coverUrl || item.thumbnail || item.cover || item.image || "");

    var meta = [];
    if (item.author || item.novel_author) meta.push(item.author || item.novel_author);
    if (item.genre_name) meta.push(item.genre_name);
    if (item.status || item.novel_status) meta.push(item.status || item.novel_status);
    if (item.totalChapters || item.max_chapters) meta.push((item.totalChapters || item.max_chapters) + " chương");

    return {
        name: title,
        link: toAbs(link),
        cover: cover,
        description: meta.join(" · "),
        host: BASE_ORIGIN
    };
}

function unwrapAstroVal(v) {
    if (v instanceof Array && v.length >= 2 && (v[0] === 0 || v[0] === 1)) {
        if (v[0] === 0) return v[1];
        if (v[0] === 1 && v[1] instanceof Array) {
            var arr = [];
            var i = 0;
            for (i = 0; i < v[1].length; i++) arr.push(unwrapAstroVal(v[1][i]));
            return arr;
        }
    }
    return v;
}

function parseAstroInitialResult(html, curPage) {
    var s = String(html || "");
    if (s.indexOf("initialResult") === -1) return null;
    var m = s.match(/props="([^"]*initialResult[^"]*)"/);
    if (!m || !m[1]) return null;
    var obj = null;
    try {
        obj = JSON.parse(decodeHtmlAttr(m[1]));
    } catch (e) {
        return null;
    }
    if (!obj || !obj.initialResult) return null;
    var res = unwrapAstroVal(obj.initialResult);
    if (!res || !res.items) return null;
    var rawItems = unwrapAstroVal(res.items);
    if (!(rawItems instanceof Array) || rawItems.length === 0) return null;

    var books = [];
    var seen = {};
    var i = 0;
    for (i = 0; i < rawItems.length; i++) {
        var it = rawItems[i];
        if (!it || typeof it !== "object") continue;
        var slug = cleanText(unwrapAstroVal(it.slug) || "");
        var title = cleanText(unwrapAstroVal(it.title) || "");
        if (!slug || !title) continue;
        var link = BASE_ORIGIN + "/truyen/" + slug;
        if (seen[link]) continue;
        seen[link] = true;
        var genreObj = unwrapAstroVal(it.genre);
        var genreName = (genreObj && genreObj.name) ? cleanText(unwrapAstroVal(genreObj.name)) : "";
        var bk = toBook({
            title: title,
            slug: slug,
            author: cleanText(unwrapAstroVal(it.author) || ""),
            coverUrl: unwrapAstroVal(it.coverUrl) || "",
            genre_name: genreName,
            status: cleanText(unwrapAstroVal(it.status) || ""),
            totalChapters: unwrapAstroVal(it.totalChapters) || 0
        });
        if (bk && bk.name && bk.link) books.push(bk);
    }

    var totalPages = parseInt(unwrapAstroVal(res.totalPages) || 0, 10);
    var nextPage = "";
    if (!isNaN(totalPages) && totalPages > curPage) {
        nextPage = String(curPage + 1);
    } else if (books.length >= 20) {
        nextPage = String(curPage + 1);
    }
    return { books: books, nextPage: nextPage };
}

function parseSsrListDoc(doc, html, curPage) {
    var astro = parseAstroInitialResult(html, curPage);
    if (astro && astro.books.length > 0) return astro;

    var order = [];
    var byLink = {};
    if (doc) {
        var links = doc.select("a[href^='/truyen/']");
        var i = 0;
        for (i = 0; i < links.size(); i++) {
            var a = links.get(i);
            var href = String(a.attr("href") || "").split("?")[0].split("#")[0];
            if (!href || href.indexOf("/chuong-") !== -1 || href.indexOf("/danh-sach-chuong") !== -1) continue;
            var m = href.match(/^\/truyen\/([^\/]+)\/?$/i);
            if (!m) continue;
            var full = BASE_ORIGIN + "/truyen/" + m[1];
            if (!byLink[full]) {
                byLink[full] = { name: "", link: full, cover: "", description: "", host: BASE_ORIGIN };
                order.push(full);
            }
            var entry = byLink[full];
            var img = safeFirst(a.select("img"));
            if (img && !entry.cover) {
                var src = String(img.attr("data-src") || img.attr("src") || "");
                if (src) entry.cover = normalizeCoverUrl(src);
                var alt = cleanText(img.attr("alt") || "").replace(/^Bìa truyện\s+/i, "").trim();
                if (alt && !entry.name) entry.name = alt;
            }
            var txt = cleanText(a.text() || "");
            if (!txt) txt = cleanText(a.attr("title") || "");
            if (txt && txt.length >= 2 && txt !== "Đọc ngay" && txt !== "Đọc từ đầu") {
                if (!entry.name || txt.length > entry.name.length) entry.name = txt;
            }
        }
    }

    var books = [];
    var k = 0;
    for (k = 0; k < order.length; k++) {
        var b = byLink[order[k]];
        if (b && b.name && b.link) books.push(b);
    }

    var nextPage = "";
    if (doc) {
        var nextEl = safeFirst(doc.select("a[href*='page=" + (curPage + 1) + "']"));
        if (nextEl) nextPage = String(curPage + 1);
    }
    return { books: books, nextPage: nextPage };
}
