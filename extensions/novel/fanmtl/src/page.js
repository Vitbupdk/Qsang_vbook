load('config.js');
function execute(url) {
    var detailUrl = toUrl(url);
    var doc = fanDocument(detailUrl, "#chpagedlist .chapter-list a");
    if (!doc) return Response.error("Không tải được mục lục từ FanMTL.");

    // FanMTL embeds page zero and links to the last page even in long books.
    var pages = [detailUrl];
    var last = 0;
    var template = "";
    doc.select("#chpagedlist .pagination a[href]").forEach(function (e) {
        var href = e.attr("href");
        var match = href.match(/^\/e\/extend\/fy\.php\?page=(\d+)&wjm=/);
        if (match && Number(match[1]) > last) {
            last = Number(match[1]);
            template = href;
        }
    });
    for (var page = 1; page <= last; page++) {
        pages.push(toUrl(template.replace(/page=\d+/, "page=" + page)));
    }
    return Response.success(pages);
}
