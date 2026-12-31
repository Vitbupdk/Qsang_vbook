var BASE_URL = 'https://www.fanmtl.com';
try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, '');
    }
} catch (error) {
}

function toUrl(url) {
    if (!url) {
        return '';
    }
    url = (url + '').trim();
    if (url.indexOf('//') === 0) {
        return 'https:' + url;
    }
    if (url.indexOf('http') === 0) {
        return url.replace(/^https?:\/\/(?:www\.)?fanmtl\.com/i, BASE_URL);
    }
    if (url.charAt(0) !== '/') {
        url = '/' + url;
    }
    return BASE_URL + url;
}

function cleanText(text) {
    return (text || '').replace(/\s+/g, ' ').trim();
}

function imageUrl(el) {
    if (!el) {
        return '';
    }
    var cover = el.attr('data-src') || el.attr('data-original') || el.attr('src') || '';
    return toUrl(cover);
}

function fanDocument(url, selector, key) {
    url = toUrl(url);
    var options = { timeout: 5000 };
    if (key) {
        options.method = "POST";
        options.headers = { "Content-Type": "application/x-www-form-urlencoded" };
        options.body = "show=title&tempid=1&tbname=news&keyboard=" + encodeURIComponent(key);
    }
    var response = fetch(url, options);
    if (response.ok) {
        var doc = response.html();
        return doc.select(selector).size() ? doc : null;
    }
    if (response.status !== 504 || response.url) return null;

    // On some networks only WebView can reach FanMTL.
    var browser;
    try {
        browser = Engine.newBrowser();
        browser.block([".*\\.(jpg|jpeg|webp|gif|png|css|woff2?)(\\?.*)?$"]);
        if (!key) {
            var page = browser.launch(url, 12000);
            return page && page.select(selector).size() ? page : null;
        }

        // FanMTL only accepts POST. The result title appears before the list.
        var value = key.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
        browser.loadHtml(BASE_URL + '/', '<form method="post" action="/e/search/index.php">' +
            '<input name="show" value="title"><input name="tempid" value="1">' +
            '<input name="tbname" value="news"><input name="keyboard" value="' + value + '"></form>');
        browser.callJs("document.forms[0].submit(); ''", 2000);
        for (var i = 0; i < 30; i++) {
            var result = browser.html(300);
            if (result.select(selector).size()) return result;
            if (result.select("title").text() === "Message hint") break;
        }
        return null;
    } catch (error) {
        return null;
    } finally {
        if (browser) browser.close();
    }
}
