load('config.js');
function execute(key, page) {
    key = cleanText(key);
    if (!key) return Response.success([], "");
    var doc = page && page.indexOf("/e/search/result/") === 0
        ? fanDocument(page, ".novel-list .novel-item")
        : fanDocument("/e/search/index.php", ".novel-list .novel-item", key);
    if (!doc) return Response.error("Không tải được kết quả tìm kiếm từ FanMTL.");

    doc.select(".novel-stats .material-icons").remove();
    var novelList = [];
    var seen = {};
    doc.select(".novel-list .novel-item").forEach(function (e) {
        var linkEl = e.select('a[href*="/novel/"]').first();
        if (!linkEl || !linkEl.attr("href")) {
            return;
        }
        var link = toUrl(linkEl.attr("href"));
        if (seen[link]) {
            return;
        }
        seen[link] = true;
        novelList.push({
            name: cleanText(e.select(".novel-title").text()) || cleanText(linkEl.attr("title")),
            link: link,
            description: cleanText(e.select(".novel-stats").text()),
            cover: imageUrl(e.select("img").first()),
            host: BASE_URL,
            tag: cleanText(e.select(".status").text())
        });
    });

    var next = "";
    doc.select(".pagination a[href]").forEach(function (e) {
        if (cleanText(e.text()) === ">") next = e.attr("href");
    });
    return Response.success(novelList, next === page ? "" : next);
}
