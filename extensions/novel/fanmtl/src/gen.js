load('config.js');
function execute(url, page) {
    if (!page) {
        page = '1';
    }
    var pageIndex = parseInt(page) - 1;
    if (isNaN(pageIndex) || pageIndex < 0) {
        pageIndex = 0;
    }

    var pageUrl = toUrl(url);
    if (pageUrl.indexOf('{{page}}') >= 0) {
        pageUrl = pageUrl.replace('{{page}}', pageIndex);
    } else {
        pageUrl = pageUrl.replace(/-\d+\.html(\?.*)?$/, '-' + pageIndex + '.html$1');
    }

    var doc = fanDocument(pageUrl, ".novel-list .novel-item");
    if (!doc) return Response.error("Không tải được danh sách truyện từ FanMTL.");

    doc.select(".novel-stats .material-icons").remove();
    var novelList = [];
    var seen = {};

    doc.select("section .novel-list .novel-item, #popular-novel-section .novel-item, #new-novel-section .novel-item").forEach(function (e) {
        var linkEl = e.select('a[href*="/novel/"]').first();
        if (!linkEl || !linkEl.attr("href")) {
            return;
        }
        var link = toUrl(linkEl.attr("href"));
        if (seen[link]) {
            return;
        }
        seen[link] = true;

        var name = cleanText(e.select(".novel-title").first().text()) || cleanText(linkEl.attr("title"));
        var desc = cleanText(e.select(".novel-stats").text());
        var tag = cleanText(e.select(".status").text());
        novelList.push({
            name: name,
            link: link,
            description: desc,
            cover: imageUrl(e.select("img").first()),
            host: BASE_URL,
            tag: tag
        });
    });

    var next = '';
    doc.select(".pagination a").forEach(function (e) {
        if (!next && cleanText(e.text()) === '>') {
            next = String(pageIndex + 2);
        }
    });

    return Response.success(novelList, next);
}
