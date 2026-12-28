// book.js — renderer danh sach dung chung cua Truyen Full (truyenfull.live).
// home.js / genre.js tro ve book.js; input la duong dan chuyen muc
// (/danh-sach/... hoac /the-loai/... hoac /tac-gia/...) hoac URL day du.
// Phan trang dang /trang-N/ (tim kiem dang /tim-kiem/?tukhoa=...&page=N).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function listBooks(url, page) {
    var doc = fetchLiveDoc(url);
    if (!doc) return { items: [], next: "", error: "Không tải được trang danh sách: " + url };
    var parsed = parseListPage(doc, page);
    return { items: parsed.items, next: parsed.next, error: "" };
}

function listBooksResponse(url, page) {
    var result = listBooks(url, page);
    if (result.error) return Response.error(result.error);
    return Response.success(result.items, result.next);
}

function execute(query, page) {
    query = query || "";
    page = page || "1";
    var url = "";
    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        url = query.indexOf("http") === 0 ? query : BASE_URL + query;
    } else if (query) {
        url = BASE_URL + "/tim-kiem/?tukhoa=" + encodeURIComponent(query);
    } else {
        url = BASE_URL + "/danh-sach/truyen-moi/";
    }
    return listBooksResponse(listPageUrl(url, page), page);
}
