// search.js — tim kiem theo tu khoa cua Truyen Full (truyenfull.live).
// Route tim kiem: /tim-kiem/?tukhoa=<kw> (trang N: &page=N), 27 truyen/trang.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(query, page) {
    query = query || "";
    page = page || "1";
    var cur = parseInt(page, 10);
    if (isNaN(cur) || cur < 1) cur = 1;

    var baseUrl = "";
    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        baseUrl = query.indexOf("http") === 0 ? query : BASE_URL + query;
    } else {
        var kw = String(query).replace(/^\s+|\s+$/g, "");
        if (!kw) return Response.success([], "");
        baseUrl = BASE_URL + "/tim-kiem/?tukhoa=" + encodeURIComponent(kw);
    }
    var url = listPageUrl(baseUrl, String(cur));

    var doc = fetchLiveDoc(url);
    if (!doc) return Response.error("Không tải được kết quả tìm kiếm: " + url);

    var parsed = parseListPage(doc, String(cur));
    return Response.success(parsed.items, parsed.next);
}
