load('config.js');
function execute(url) {
    var selector = '#chpagedlist .chapter-list a[href*="/novel/"]';
    var doc = fanDocument(url, selector);
    if (!doc) return Response.error("Không tải được trang mục lục từ FanMTL.");

    // Deleted chapters leave gaps in the numbering. Use the published links.
    var chapList = [];
    doc.select(selector).forEach(function (e) {
        chapList.push({
            name: cleanText(e.select(".chapter-title").text()) || cleanText(e.text()),
            url: toUrl(e.attr("href")),
            host: BASE_URL
        });
    });
    return Response.success(chapList);
}
