// genre.js — danh sach ke sach (bookshelf) cua Project Gutenberg.
//
// GET /ebooks/bookshelf/ (kiem chung live 2026-12-05: ~363 ke sach tu
// "Adventure" den "Zoology", moi muc la a[href=/ebooks/bookshelf/<so>]).
// Moi muc tro ve list.js voi input la URL ke sach (list.js tu tai danh
// sach sach trong ke + phan trang bang start_index).
//
// Nap file: config.js, config-helpers.js, fetch-helpers.js,
// rate-limit.js, safe-first.js, helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute() {
    rateLimitDelay("www.gutenberg.org");
    var doc = fetchDoc(BASE_URL + "/ebooks/bookshelf/");
    if (!doc) return Response.error("Không tải được danh sách kệ sách: " + BASE_URL + "/ebooks/bookshelf/");

    var genres = [];
    var seen = {};
    doc.select('a[href^="/ebooks/bookshelf/"]').forEach(function (el) {
        var href = el.attr("href");
        if (!href || !/\/ebooks\/bookshelf\/\d+$/.test(href)) return;
        var url = absUrl(href);
        if (seen[url]) return;
        var title = cleanText(el.text());
        if (!title) return;
        seen[url] = true;
        genres.push({ title: htmlDecode(title), input: url, script: "list.js" });
    });

    if (genres.length === 0) return Response.error("Không đọc được danh sách kệ sách (site có thể đã đổi giao diện)");
    return Response.success(genres);
}
