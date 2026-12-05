// book.js - danh sach sach Project Gutenberg (phan trang start_index, 25 sach/trang).
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    var q = cleanText(query || "");
    var pageNum = parseInt(page, 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    var startIndex = (pageNum - 1) * 25 + 1;

    var url = "";
    if (!q) {
        url = stripSlash(BASE_URL) + "/ebooks/search/?sort_order=downloads";
    } else if (/^https?:\/\//i.test(q)) {
        url = normalizeUrl(q);
    } else if (q.indexOf("/") === 0) {
        url = stripSlash(BASE_URL) + q;
    } else {
        url = stripSlash(BASE_URL) + "/ebooks/search/?query=" + encodeURIComponent(q) + "&sort_order=downloads";
    }

    if (pageNum > 1) {
        url = setQueryParam(url, "start_index", String(startIndex));
    }

    var res = fetchPaced(url, false);
    if (!res.ok) return Response.error(res.error);

    var items = parseBookList(res.doc);
    if (items.length === 0 && pageNum === 1) {
        return Response.error("Không đọc được danh sách sách (site có thể đã đổi giao diện): " + url);
    }
    var next = hasNextSearchPage(res.doc, startIndex, items.length) ? String(pageNum + 1) : "";
    return Response.success(items, next);
}
