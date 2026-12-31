load("config.js");
function execute(url) {
    var loaded = fetchDocument(url);
    if (loaded.error) return Response.error(loaded.error);
    var chapters = [];
    loaded.doc.select(".book-list li a").forEach(function (element) {
        if (element.attr("href") && element.text()) chapters.push({ name: element.text(), url: normalizeUrl(element.attr("href")), host: BASE_URL });
    });
    if (!chapters.length) return Response.error("Trang nguồn không có mục lục cho sách này.");
    return Response.success(chapters);
}
