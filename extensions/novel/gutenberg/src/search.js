// search.js — tim kiem sach tren Project Gutenberg.
//
// GET /ebooks/search/?query=<tu khoa>&submit_search=Go%21 (kiem chung
// live 2026-12-05: "pride and prejudice" tra 11 ket qua, dong dau la
// Pride and Prejudice #1342). Phan trang bang start_index (25/trang):
// page token la gia tri start_index cua trang ke, "" = het.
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

function execute(query, page) {
    query = query || "";
    page = page || "";
    if (!query) return Response.error("Chưa nhập từ khóa tìm kiếm");

    var url = BASE_URL + "/ebooks/search/?query=" + encodeURIComponent(query) + "&submit_search=Go%21";
    var start = parseInt(page, 10);
    if (!isNaN(start) && start > 1) {
        url = url + "&start_index=" + start;
    }

    rateLimitDelay("www.gutenberg.org");
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được kết quả tìm kiếm: " + url);

    var items = parseBookList(doc);
    if (items.length === 0) return Response.success([], "");
    var next = nextStartIndex(doc);
    return Response.success(items, next);
}
