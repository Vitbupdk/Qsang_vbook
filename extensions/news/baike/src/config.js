var BASE_URL = "https://baike.baidu.com";
var BAIKE_UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36";
var BAIKE_ERROR = "";

function bkText(value) {
    return value === null || typeof value === "undefined" ? "" : String(value).trim();
}

function bkEscape(value) {
    return bkText(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function normalizeUrl(url) {
    url = bkText(url);
    if (url.indexOf("//") === 0) url = "https:" + url;
    if (url.charAt(0) === "/") url = BASE_URL + url;
    var path = url.replace(/^https?:\/\/baike\.baidu\.com/, "");
    var valid = /^https?:\/\/baike\.baidu\.com\//.test(url) && (/^\/item\//.test(path) || /^\/vbaike\/[^/?#]+\/\d+(?:[?#]|$)/.test(path) || (/^\/tashuo\/browse\/content\?/.test(path) && /[?&]id=[a-f0-9]+(?:[&#]|$)/i.test(path)));
    return valid ? bkEncodeUrl(url.replace(/^http:/, "https:")) : "";
}

function bkEncodeUrl(url) {
    // Keep existing percent escapes; encode only Unicode/whitespace so HTTP headers stay ASCII.
    return bkText(url).replace(/[^\x21-\x7e]+/g, function (part) { return encodeURI(part); });
}

function bkHeaders(url) {
    return { "User-Agent": BAIKE_UA, "Referer": bkEncodeUrl(url || BASE_URL + "/") };
}

function bkFetch(url) {
    return fetch(url, { headers: bkHeaders(), timeout: 15000 });
}

function bkJson(url) {
    var response = bkFetch(url);
    if (!response || !response.ok) {
        BAIKE_ERROR = "Không tải được Baidu Baike: HTTP " + (response ? response.status : "");
        return null;
    }
    try {
        return JSON.parse(String(response.text()));
    } catch (error) {
        BAIKE_ERROR = "Baidu yêu cầu xác minh. Hãy mở Baidu Baike trong trình duyệt VBook rồi thử lại.";
        return null;
    }
}

function bkDocument(url) {
    var response = bkFetch(url);
    var doc = response && response.ok ? response.html() : null;
    if (doc && doc.select("[data-region=summary], .main-text, .lsider .content .gallary img, .image-content-el .lazy-img[data-url]").size()) return doc;
    if (typeof Engine !== "undefined" && Engine.newBrowser) {
        var browser = Engine.newBrowser();
        try {
            browser.setUserAgent(BAIKE_UA);
            try { browser.launch(url, 15000); } catch (launchError) {}
            doc = Html.parse(String(browser.html(15000).html()));
            if (doc.select("[data-region=summary], .main-text, .lsider .content .gallary img, .image-content-el .lazy-img[data-url]").size()) return doc;
        } catch (browserError) {
            BAIKE_ERROR = "Không tải được nội dung Baidu Baike qua trình duyệt VBook.";
        } finally {
            browser.close();
        }
    }
    BAIKE_ERROR = "Chưa lấy được nội dung mục từ. Hãy mở liên kết trong trình duyệt VBook để kiểm tra/xác minh Baidu rồi thử lại.";
    return null;
}

function bkTabs() {
    return [
        { title: "百科冷知识", input: "@cold", script: "browse.js" },
        { title: "图解百科", input: "@graphic", script: "browse.js" },
        { title: "历史上的今天", input: "@history", script: "browse.js" },
        { title: "科学百科", input: "@science", script: "browse.js" },
        { title: "艺术百科", input: "@art", script: "browse.js" },
        { title: "非遗百科", input: "@feiyi", script: "browse.js" },
        { title: "热搜词条", input: "@hot", script: "search.js" },
        { title: "知识词条", input: "@knowledge", script: "search.js" }
    ];
}

function bkAddItem(items, title, url, cover, description) {
    url = normalizeUrl(url);
    title = bkText(title);
    if (!url || !title) return;
    for (var i = 0; i < items.length; i++) {
        if (items[i].link === url || (url.indexOf("/item/") > 0 && items[i].link.split(/[?#]/)[0] === url.split(/[?#]/)[0])) return;
    }
    items.push({ name: title, link: url, cover: bkText(cover), description: bkText(description), host: BASE_URL });
}
