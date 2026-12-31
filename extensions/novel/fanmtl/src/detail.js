load('config.js');
function execute(url) {
    var doc = fanDocument(url, "h1.novel-title");
    if (!doc) return Response.error("Không tải được chi tiết truyện từ FanMTL.");

    var status = cleanText(doc.select(".header-stats strong").last().text());
    var genres = [];
    doc.select(".categories a.property-item").forEach(function (e) {
        var href = e.attr("href");
        var title = cleanText(e.text());
        if (href && title) {
            genres.push({
                title: title,
                input: toUrl(href),
                script: "gen.js"
            });
        }
    });

    var suggests = [];
    doc.select('.related .novel-item a[href*="/novel/"], .recommends .novel-item a[href*="/novel/"]').forEach(function (e) {
        var title = cleanText(e.select(".novel-title").text()) || cleanText(e.attr("title"));
        var href = e.attr("href");
        if (title && href) {
            suggests.push({
                title: title,
                input: toUrl(href),
                script: "detail.js"
            });
        }
    });

    return Response.success({
        url: toUrl(url),
        type: "novel",
        format: "novel",
        name: cleanText(doc.select("h1.novel-title").text()),
        cover: imageUrl(doc.select(".novel-header figure.cover img, .fixed-img img").first()),
        author: cleanText(doc.select(".author span[itemprop=author]").text()),
        description: doc.select("#info .summary .content").html(),
        detail: doc.select(".header-stats, .categories").html(),
        ongoing: status.toLowerCase().indexOf("completed") < 0,
        host: BASE_URL,
        genres: genres,
        suggests: suggests
    });
}
