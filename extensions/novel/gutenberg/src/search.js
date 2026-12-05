// search.js - tim kiem sach tren Project Gutenberg.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(key, page) {
    var q = pgTrim(key);
    if (!q) return Response.error("Vui lòng nhập từ khóa tìm kiếm.");
    var base = "/ebooks/search/?query=" + encodeURIComponent(q) + "&sort_order=downloads";
    var target = pgBuildPagedUrl(base, page);
    var r = pgFetchText(target);
    if (!r.ok) return Response.error(pgErr("Không tìm kiếm được sách", r, target));

    var doc = Html.parse(r.text);
    var books = pgParseBookList(doc);
    var next = pgNextPage(target, doc, page, books.length);
    return Response.success(books, next);
}
