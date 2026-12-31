load('config.js');

function execute(url, page) {
    if (!page) page = '1';

    var fullUrl = normalizeUrl(url);
    if (page !== '1') {
        fullUrl += (fullUrl.indexOf('?') >= 0 ? '&' : '?') + 'page=' + page;
    }

    var response = fetch(fullUrl);
    if (!response.ok) return Response.error('HTTP ' + response.status);

    var doc = response.html();
    var data = [];

    var elements = doc.select(".post-feed-item");
    for (var i = 0; i < elements.size(); i++) {
        var e = elements.get(i);
        var a = e.select(".post-title--inline h3 a.link, h3 a.link").first();
        if (a !== null) {
            var href = a.attr("href") + "";
            var path = href.replace(BASE_URL, "");
            if (!/^\/(?:p|announcements)\/[^/?#]+$/.test(path)) continue;

            var coverEl = e.select("img.avatar").first();
            var authorEl = e.select(".post-author__name, .user--inline a[href^=/u/]").first();
            var timeEl = e.select(".post-meta .text-muted span[title]").first();
            var cover = coverEl !== null ? coverEl.attr("src") + "" : "";
            var author = authorEl !== null ? authorEl.text() + "" : "";
            var time = timeEl !== null ? timeEl.attr("title") + "" : "";
            var tags = [];
            var tagElements = e.select(".tags a");
            for (var j = 0; j < tagElements.size(); j++) {
                tags.push(String(tagElements.get(j).text()));
            }
            var readingTime = String(e.select(".post-reading_time").text());
            if (readingTime) tags.push(readingTime);

            data.push({
                name: a.text() + "",
                link: href.indexOf('http') === 0 ? href : BASE_URL + href,
                cover: cover,
                author: author,
                time: time,
                tag: tags.join(" · "),
                host: BASE_URL
            });
        }
    }

    var next = "";
    var nextHref = String(doc.select(".pagination a[rel=next][href]").attr("href"));
    var nextPage = /[?&]page=(\d+)/.exec(nextHref);
    if (nextPage && parseInt(nextPage[1], 10) > parseInt(page, 10)) next = nextPage[1];

    return Response.success(data, next);
}
