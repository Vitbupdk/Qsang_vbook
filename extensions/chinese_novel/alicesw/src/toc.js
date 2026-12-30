// toc.js — muc luc truyen alicesw.
// Lay book_id noi bo tu HTML trang chi tiet (/books/<book_no>), sau do goi
// /api/v1/books/<book_id>/chapters de lay toan bo danh sach chuong JSON.
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function execute(url) {
    url = buildAbsoluteUrl(toWww(url));
    if (!url) return Response.error("Đường dẫn truyện không hợp lệ");
    var pageRes = fetchPage(url);
    if (!pageRes.ok) return Response.error("Không tải được trang truyện (HTTP " + pageRes.status + ")");
    var rawHtml = safeString(pageRes.text());
    var bookId = extractBookIdFromHtml(rawHtml);

    var data = [];
    var seen = {};
    if (bookId) {
        var apiRes = fetchPage(BASE_URL + "/api/v1/books/" + bookId + "/chapters");
        if (!apiRes.ok) return Response.error("Không tải được mục lục (HTTP " + apiRes.status + ")");
        var json = parseJsonResponse(apiRes);
        if (!json || !json.data) return Response.error("Không đọc được dữ liệu mục lục");
        var list = json.data;
        for (var i = 0; i < list.length; i++) {
            var ch = list[i];
            if (!ch || !ch.chapter_no) continue;
            var key = String(ch.chapter_no);
            if (seen[key]) continue;
            seen[key] = true;
            var chName = cleanText(ch.display_title || ch.title || ("第" + ch.chapter_number + "章"));
            data.push({
                name: chName,
                url: BASE_URL + "/read/" + key,
                host: BASE_URL
            });
        }
    } else {
        var doc = pageRes.html();
        var links = doc.select("#chapters a[href^='/read/']");
        for (var j = 0; j < links.size(); j++) {
            var a = links.get(j);
            var href = safeString(a.attr("href"));
            if (!href || seen[href]) continue;
            var titleSpan = safeFirst(a.select("[class*='ChapterList_title']"));
            var title = titleSpan ? cleanText(titleSpan.text()) : cleanText(a.text());
            if (!title || title === "开始阅读") continue;
            seen[href] = true;
            data.push({
                name: title,
                url: buildAbsoluteUrl(href),
                host: BASE_URL
            });
        }
    }

    if (data.length === 0) return Response.error("Không thấy chương nào trong mục lục");
    return Response.success(data);
}
