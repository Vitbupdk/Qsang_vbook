load("config.js");

function execute(url) {
    var target = normalizeUrl(url).replace("/xem-phim/", "/chi-tiet-phim/");
    var res = fetch(target, { timeout: 25000, headers: TTH_HEADERS });
    if (!res || !res.ok) {
        return Response.error("Không tải được danh sách phần/tập (HTTP " + (res ? res.status : 0) + ").");
    }
    var doc = res.html();
    var chapters = [];
    var seen = {};

    // Multi-part series: a.series-parts__item
    var parts = doc.select('a.series-parts__item[href*="/xem-phim/"]');
    for (var i = 0; i < parts.size(); i++) {
        var a = parts.get(i);
        var href = a.attr("href");
        if (!href) continue;
        var link = normalizeUrl(href);
        if (seen[link]) continue;
        seen[link] = true;
        var numEl = a.select(".series-parts__number");
        var titleEl = a.select(".series-parts__title");
        var num = numEl.size() > 0 ? cleanText(numEl.first().text()) : "";
        var ttl = titleEl.size() > 0 ? cleanText(titleEl.first().text()) : cleanText(a.text());
        var label = num ? (num + (ttl ? " · " + ttl : "")) : (ttl || ("Phần " + (i + 1)));
        chapters.push({ name: label, url: link, host: BASE_URL });
    }

    // Single-part movie fallback: primary watch button
    if (chapters.length === 0) {
        var watchBtns = doc.select('.tp-detail__actions a[href*="/xem-phim/"], a[href*="/xem-phim/"]');
        if (watchBtns.size() > 0) {
            var wHref = watchBtns.first().attr("href");
            if (wHref) {
                var h1s = doc.select("h1");
                var title = h1s.size() > 0 ? cleanText(h1s.first().text()) : "Xem phim";
                chapters.push({ name: "Full · " + title, url: normalizeUrl(wHref), host: BASE_URL });
            }
        }
    }

    if (chapters.length === 0) {
        return Response.error("Không tìm thấy tập phim nào.");
    }
    return Response.success(chapters);
}
