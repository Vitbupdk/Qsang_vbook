// search.js - tim kiem sach Project Gutenberg theo tu khoa (25 sach/trang).
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    var q = cleanText(query || "");
    if (!q) return Response.error("Chưa nhập từ khóa tìm kiếm");

    var pageNum = parseInt(page, 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    var startIndex = (pageNum - 1) * 25 + 1;

    var url = stripSlash(BASE_URL) + "/ebooks/search/?query=" + encodeURIComponent(q);
    if (pageNum > 1) {
        url = setQueryParam(url, "start_index", String(startIndex));
    }

    var res = fetchPaced(url, false);
    if (!res.ok) return Response.error(res.error);

    var items = parseBookList(res.doc);
    var next = hasNextSearchPage(res.doc, startIndex, items.length) ? String(pageNum + 1) : "";
    return Response.success(items, next);
}
