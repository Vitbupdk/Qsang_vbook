// book.js - danh sach sach Project Gutenberg theo tab / the loai / top 100.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(url, page) {
    var target = pgBuildPagedUrl(url, page);
    var r = pgFetchText(target);
    if (!r.ok) return Response.error(pgErr("Không tải được danh sách sách", r, target));

    var doc = Html.parse(r.text);
    var books = pgParseBookList(doc);
    var next = pgNextPage(target, doc, page, books.length);
    return Response.success(books, next);
}
