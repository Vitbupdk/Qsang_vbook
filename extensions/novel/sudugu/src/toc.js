load('config.js');

function execute(url) {
    var bookUrl = getBookUrl(normalizeUrl(url));
    var pageUrl = bookUrl;
    var data = [];
    var seenChapters = {};
    var seenPages = {};
    var pageCount = 0;

    while (pageUrl && !seenPages[pageUrl] && pageCount < 200) {
        seenPages[pageUrl] = true;
        pageCount++;

        var response = fetch(pageUrl);
        if (!response || !response.ok) {
            return Response.error("Không thể tải trang mục lục: " + pageUrl);
        }

        var doc = response.html();
        var el = doc.select("#list li a[href]");
        for (var i = 0; i < el.size(); i++) {
            var e = el.get(i);
            var chapterUrl = absoluteUrl(e.attr("href") + "");
            if (!chapterUrl || seenChapters[chapterUrl]) continue;
            seenChapters[chapterUrl] = true;
            data.push({
                name: (e.text() + "").replace(/\s+/g, " ").trim(),
                url: chapterUrl,
                host: BASE_URL
            });
        }

        var nextHref = doc.select("#pages a.gr[href]").attr("href") + "";
        pageUrl = nextHref ? tocPageUrl(bookUrl, nextHref) : "";
    }

    if (data.length === 0) return Response.error("Không tìm thấy chương");
    return Response.success(data);
}

function getBookUrl(url) {
    url = (url + "").replace(/[#?].*$/, "");
    url = url.replace(/p-\d+\.html$/i, "");
    if (url.slice(-1) !== "/") url += "/";
    return url;
}

function tocPageUrl(bookUrl, href) {
    href = (href + "").replace(/#.*$/, "");
    if (/^https?:\/\//i.test(href)) return normalizeUrl(href);
    if (href.indexOf("/") === 0) return absoluteUrl(href);
    return bookUrl + href.replace(/^\.\//, "");
}
