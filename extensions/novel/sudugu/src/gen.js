load('config.js');
function execute(url, page) {
    url = (url || "/") + "";
    var requestUrl = getRequestUrl(url, page);
    var isHome = requestUrl.replace(/\/$/, "") === BASE_URL.replace(/\/$/, "");
    var response = fetch(requestUrl);
    if (response && response.ok) {
        var doc = response.html();
        var data = [];
        var seen = {};
        var selector = isHome ? ".container .item, .container ul.list li" : ".container .item";
        doc.select(selector).forEach(function(e) {
            var titleLink = e.select("h3 > a, h1 > a, p > a").first();
            var link = absoluteUrl(titleLink.attr("href") + "");
            if (!link || seen[link]) return;
            seen[link] = true;
            data.push({
                name: (titleLink.text() + "").replace("《", "").replace("》", ""),
                link: link,
                cover: absoluteUrl(e.select("a > img").first().attr("src") + ""),
                description: e.select(".item div > p:nth-child(3) > a").text() + "",
                host: BASE_URL
            });
        });
        if (data.length === 0) return Response.error("Không tìm thấy truyện");
        var next = "";
        var nextElements = doc.select(".page a:contains(下一页)[href]");
        if (nextElements.size() > 0) {
            var nextHref = nextElements.first().attr("href") + "";
            if (nextHref) next = String(absoluteUrl(nextHref));
        }
        return Response.success(data, next);
    }
    return Response.error("Không thể tải danh sách truyện");
}

function getRequestUrl(url, page) {
    var baseUrl = normalizeUrl(url);
    var pageValue = page === undefined || page === null ? "" : (page + "");

    if (!pageValue || pageValue === "1") return baseUrl;
    if (/^https?:\/\//i.test(pageValue) || pageValue.indexOf("/") === 0) {
        return normalizeUrl(pageValue);
    }

    if (/^\d+$/.test(pageValue)) {
        if (/\/\d+\.html$/i.test(baseUrl)) {
            return baseUrl.replace(/\/\d+\.html$/i, "/" + pageValue + ".html");
        }
        if (/-\d+\.html$/i.test(baseUrl)) {
            return baseUrl.replace(/-\d+\.html$/i, "-" + pageValue + ".html");
        }
        if (/\.html$/i.test(baseUrl)) {
            return baseUrl.replace(/\.html$/i, "-" + pageValue + ".html");
        }
        if (baseUrl.slice(-1) !== "/") baseUrl += "/";
        return baseUrl + pageValue + ".html";
    }

    return baseUrl;
}
