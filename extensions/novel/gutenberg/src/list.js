// list.js — renderer danh sach dung chung cua Project Gutenberg.
//
// Dung cho tab home (input la duong dan /ebooks/search/?sort_order=...),
// muc genre (input la URL ke sach /ebooks/bookshelf/<so>) va chu de tren
// trang chi tiet (input la URL /ebooks/subject/<so>). Phan trang bang
// start_index (25 sach/trang): page token la gia tri start_index cua
// trang ke (lay tu <link rel="next">), "" = het.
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
    if (!query) return Response.error("Chưa có đường dẫn danh sách");

    var url = query;
    if (query.indexOf("/") === 0) url = BASE_URL + query;
    else if (query.indexOf("http") === 0) url = normalizeUrl(query);

    // Ghe start_index cua trang ke (page token tu lan goi truoc).
    var start = parseInt(page, 10);
    if (!isNaN(start) && start > 1) {
        url = url + (url.indexOf("?") === -1 ? "?" : "&") + "start_index=" + start;
    }

    rateLimitDelay("www.gutenberg.org");
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được trang danh sách: " + url);

    var items = parseBookList(doc);
    if (items.length === 0) items = parseTopList(doc);
    if (items.length === 0) return Response.error("Không đọc được danh sách (site có thể đã đổi giao diện): " + url);

    var next = nextStartIndex(doc);
    return Response.success(items, next);
}
