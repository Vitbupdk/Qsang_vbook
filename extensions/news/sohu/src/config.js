var BASE_URL = "https://www.sohu.com";
var SOHU_NO_COVER = "https://raw.githubusercontent.com/duongden/vbook/main/nocover.png";
var SOHU_PC_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

function shTrim(value) {
    if (value === null || typeof value === "undefined") return "";
    return String(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function shHeaders(extra) {
    var headers = {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8",
        "User-Agent": SOHU_PC_UA,
        "Referer": BASE_URL + "/"
    };
    if (extra) {
        for (var key in extra) {
            if (extra.hasOwnProperty(key)) headers[key] = String(extra[key]);
        }
    }
    return headers;
}

function shFetch(url, options) {
    options = options || {};
    options.headers = shHeaders(options.headers || null);
    if (!options.timeout) options.timeout = 15000;
    return fetch(url, options);
}

function shAbs(url) {
    url = shTrim(url);
    if (!url) return "";
    url = url.replace(/&amp;/g, "&");
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    return BASE_URL + "/" + url;
}

function shImageUrl(url) {
    url = shTrim(url);
    if (/^(?:\/\/)?asc_/.test(url)) {
        // Sohu's decryptASCII("sohuIndex"): key sum % 128 = 55.
        var encoded = url.replace(/^(?:\/\/)?asc_/, "");
        url = "";
        for (var i = 0; i < encoded.length; i++) {
            var code = encoded.charCodeAt(i) - 55 + 94;
            if (code < 32 || code >= 127) code -= 94;
            url += String.fromCharCode(code);
        }
    }
    url = shAbs(url);
    return /^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[^\s<>"\\]*)?$/i.test(url) ? url : "";
}

function shCleanUrl(url) {
    url = shAbs(url);
    var hash = url.indexOf("#");
    if (hash >= 0) url = url.substring(0, hash);
    var q = url.indexOf("?");
    if (q >= 0) url = url.substring(0, q);
    return url.replace(/^https?:\/\/(?:www\.|m\.)?sohu\.com\/a\//, BASE_URL + "/a/").replace(/\/$/, "");
}

function shIsArticle(url) {
    return /^https?:\/\/(www\.|m\.)?sohu\.com\/a\/\d+_\d+$/.test(shCleanUrl(url));
}

function shMeta(doc, selector) {
    var el = doc.select(selector).first();
    return el ? shTrim(el.attr("content") + "") : "";
}

function shTitleFromDoc(doc) {
    var metaTitle = shMeta(doc, "meta[property=og:title]");
    if (metaTitle) return metaTitle;
    var title = shTrim(doc.select(".text-title h1, h1").first() ? doc.select(".text-title h1, h1").first().text() + "" : "");
    return title;
}

function shPushArticle(data, seen, title, link, cover, desc, tag) {
    link = shCleanUrl(link);
    title = shTrim(title);
    if (!title || !shIsArticle(link)) return;
    if (seen[link]) {
        if (cover && seen[link].cover === SOHU_NO_COVER) seen[link].cover = cover;
        return;
    }
    var item = {
        name: title,
        link: link,
        cover: cover || SOHU_NO_COVER,
        description: shTrim(desc),
        host: BASE_URL,
        tag: shTrim(tag)
    };
    seen[link] = item;
    data.push(item);
}
