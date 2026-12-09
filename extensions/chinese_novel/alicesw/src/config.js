// config.js — cau hinh goc cua extension alicesw (alicesw.com).
//
// BASE_URL mac dinh la domain chinh; nguoi dung doi domain trong cai dat
// (config DOMAIN trong plugin.json) thi gia tri do se override qua bien
// DOMAIN duoc app inject, nam trong try/catch. Luu y: DOMAIN la bien do
// app inject — chi duoc THAM CHIEU trong try/catch, KHONG duoc khai bao
// var trung ten.
//
// Site da chuyen sang Next.js + API /api/v1 (kiem chung live 2026-12-09).
// Giu UA mobile co dinh va pacing qua rateLimitDelay (file rate-limit.js).
//
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://www.alicesw.com";

try {
    if (DOMAIN) {
        BASE_URL = DOMAIN;
    }
} catch (e) {
}

var MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function safeString(value) {
    return value == null ? "" : String(value).trim();
}

function cleanText(value) {
    return safeString(value).replace(/\s+/g, " ");
}

function normalizeUrl(url) {
    url = safeString(url);
    if (!url) return "";
    url = url.replace(/^[a-z]+:\/\/[^\/]+/i, "");
    url = url.replace(/[?#].*$/, "");
    if (!url) return "";
    if (url.charAt(0) !== "/") url = "/" + url;
    if (url.length > 1) url = url.replace(/\/+$/, "");
    return url;
}

function buildAbsoluteUrl(path) {
    path = safeString(path);
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    if (path.indexOf("//") === 0) return "https:" + path;
    if (path.charAt(0) !== "/") path = "/" + path;
    return BASE_URL.replace(/\/+$/, "") + path;
}

function toWww(url) {
    url = safeString(url);
    return url.replace(/^https?:\/\/alicesw\.com/i, "https://www.alicesw.com");
}

function resolveCoverUrl(cover) {
    cover = safeString(cover);
    if (!cover) return "";
    if (/^https?:\/\//i.test(cover)) return cover;
    if (cover.indexOf("//") === 0) return "https:" + cover;
    if (cover.charAt(0) !== "/") cover = "/" + cover;
    return BASE_URL.replace(/\/+$/, "") + cover;
}

function fetchPage(url, options) {
    if (!options) options = {};
    try {
        if (typeof rateLimitDelay === "function") {
            rateLimitDelay(BASE_URL, 500, 1500);
        }
    } catch (e) {
    }
    var headers = {
        "User-Agent": MOBILE_UA,
        "Accept": "text/html,application/json,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
        "Referer": BASE_URL + "/"
    };
    if (options.headers) {
        for (var key in options.headers) {
            headers[key] = options.headers[key];
        }
    }
    options.headers = headers;
    return fetch(url, options);
}

function parseJsonResponse(response) {
    if (!response) return null;
    try {
        var data = response.json();
        if (data) return data;
    } catch (e) {
    }
    try {
        var text = safeString(response.text());
        if (text) return JSON.parse(text);
    } catch (e2) {
    }
    return null;
}

function extractBookIdFromHtml(html) {
    html = String(html || "");
    var m = html.match(/\\"book_id\\":(\d+)/);
    if (m) return m[1];
    m = html.match(/"book_id":(\d+)/);
    if (m) return m[1];
    m = html.match(/\\"target_id\\":(\d+)/);
    if (m) return m[1];
    return "";
}

function formatWordCount(words) {
    var n = parseInt(words, 10);
    if (!n || n <= 0) return "";
    if (n >= 10000) {
        return (Math.round(n / 1000) / 10) + "万字";
    }
    return n + "字";
}

function mapSearchItems(items) {
    var data = [];
    if (!items || !items.length) return data;
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (!item || !item.book_no) continue;
        var title = cleanText(item.title);
        if (!title) continue;
        var parts = [];
        var author = cleanText(item.author_name || item.original_author);
        if (author) parts.push(author);
        var wc = formatWordCount(item.word_count);
        if (wc) parts.push(wc);
        if (item.is_finished === true || item.status === "completed") {
            parts.push("已完结");
        } else if (item.is_finished === false) {
            parts.push("连载中");
        }
        var syn = cleanText(item.synopsis);
        var desc = parts.join(" · ");
        if (syn) desc = desc ? (desc + " | " + syn) : syn;
        var tag = "";
        if (item.tags && item.tags.length > 0) {
            tag = cleanText(item.tags[0]);
        }
        var entry = {
            name: title,
            link: "/books/" + item.book_no,
            description: desc,
            host: BASE_URL
        };
        var cover = resolveCoverUrl(item.cover_url);
        if (cover) entry.cover = cover;
        if (tag) entry.tag = tag;
        data.push(entry);
    }
    return data;
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function textToHtml(text) {
    var lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    var out = [];
    for (var i = 0; i < lines.length; i++) {
        var line = lines[i].replace(/^\s+|\s+$/g, "");
        if (!line) continue;
        out.push("<p>" + escapeHtml(line) + "</p>");
    }
    return out.join("");
}
