var BASE_URL = 'https://novelnext.me';
try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, '');
    }
} catch (error) {
}

function toUrl(url) {
    if (!url) return '';
    url = String(url).trim();
    if (url.indexOf('//') === 0) url = 'https:' + url;
    url = url.replace(/^https?:\/\/(?:www\.)?(?:novel-next\.com|novelnext\.me)(?=\/|$)/i, '');
    if (/^https?:\/\//i.test(url)) return url;
    if (url.charAt(0) !== '/') url = '/' + url;
    return BASE_URL + url.replace(/^\/novel\//, '/novelnext/');
}

function novelDocument(url) {
    // Native requests intermittently return 504 or 429 on the same public pages.
    var browser;
    try {
        browser = Engine.newBrowser();
        browser.block([".*\\.(jpg|jpeg|webp|gif|png|css|woff2?|js)(\\?.*)?$"]);
        return browser.launch(toUrl(url), 12000);
    } catch (error) {
        return null;
    } finally {
        if (browser) browser.close();
    }
}

function novelList(url, page) {
    // The genre route decodes the slug twice, including the literal & and +.
    if (url.indexOf('/genre/') !== -1) url = url.replace(/%(26|2B)/gi, '%25$1');
    if (page && page !== '1') {
        url += (url.indexOf('?') >= 0 ? '&' : '?') + 'page=' + page;
    }
    var doc = novelDocument(url);
    if (!doc) return Response.error("Cannot load NovelNext list.");

    var items = [];
    var list = doc.select(".col-novel-main .list-novel");
    list.select(".row").forEach(function (e) {
        var title = e.select(".novel-title a[href]").first();
        if (!title.attr("href")) return;
        var image = e.select(".cover").first();
        items.push({
            name: title.text(),
            link: toUrl(title.attr("href")),
            description: e.select(".author").text(),
            cover: toUrl(image.attr("data-src") || image.attr("src")),
            host: BASE_URL
        });
    });
    if (!items.length && !/No results found/i.test(list.text())) {
        return Response.error("NovelNext list unavailable.");
    }
    var href = doc.select(".pagination li.next:not(.disabled) a").attr("href");
    var match = href.match(/[?&]page=(\d+)/);
    var next = match && Number(match[1]) > Number(page || 1) ? match[1] : '';
    return Response.success(items, next);
}
