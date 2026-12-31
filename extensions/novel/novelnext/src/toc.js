load('config.js');
function execute(url) {
    var doc = novelDocument(url);
    if (!doc) return Response.error("Cannot load NovelNext chapters.");
    var chapList = [];
    doc.select("#list-chapter .list-chapter li a[href]").forEach(function (e) {
        chapList.push({
            name: e.text(),
            url: toUrl(e.attr("href")),
            host: BASE_URL
        });
    });
    if (!chapList.length) return Response.error("NovelNext chapter list unavailable.");
    return Response.success(chapList);
}
