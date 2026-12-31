load('config.js');
function execute(url) {
    var doc = novelDocument(url);
    if (!doc) return Response.error("Cannot load NovelNext detail.");
    var novelTitle = doc.select('meta[property="og:novel:novel_name"]').attr("content");
    if (!novelTitle) return Response.error("NovelNext book unavailable.");

    var info = doc.select(".info-meta");
    var image = doc.select("div.book img");
    var cover = doc.select('meta[property="og:image"]').attr("content") ||
        image.attr("data-src") || image.attr("src");
    var genres = [];
    info.select('a[href*="/genre/"]').forEach(function (e) {
        genres.push({ title: e.text(), input: e.attr("href"), script: "gen.js" });
    });
    return Response.success({
        name: novelTitle,
        cover: toUrl(cover),
        author: doc.select('meta[property="og:novel:author"]').attr("content"),
        description: doc.select("div.desc-text").text().replace(/\s+Novel keywords:.*$/i, ""),
        detail: info.html(),
        genres: genres,
        url: toUrl(doc.select('link[rel=canonical]').attr("href") || url),
        type: "novel",
        format: "novel",
        ongoing: !/^completed$/i.test(doc.select('meta[property="og:novel:status"]').attr("content")),
        host: BASE_URL
    });
}
