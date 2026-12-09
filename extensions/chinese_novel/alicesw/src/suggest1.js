// suggest1.js — danh sach truyen theo tag (/api/v1/search?tag=...).
// Input do detail.js truyen (/search?tag=... hoac BASE_URL + /search?tag=...).
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function extractTag(input) {
    var s = safeString(input);
    var m = s.match(/[?&]tag=([^&]*)/);
    if (m) {
        try {
            return decodeURIComponent(m[1]);
        } catch (e) {
            return m[1];
        }
    }
    return s;
}

function execute(key, page) {
    var tag = extractTag(key);
    if (!tag) return Response.success([], "");
    if (!page) page = "1";
    var url = BASE_URL + "/api/v1/search?tag=" + encodeURIComponent(tag) + "&page=" + encodeURIComponent(page) + "&page_size=20";
    var response = fetchPage(url);
    if (!response.ok) return Response.error("Không tải được danh sách tag (HTTP " + response.status + ")");
    var json = parseJsonResponse(response);
    if (!json || !json.data) return Response.error("Không đọc được danh sách tag");
    var data = mapSearchItems(json.data.items);
    var pageNum = parseInt(page, 10) || 1;
    var totalPages = parseInt(json.data.total_pages, 10) || 1;
    var next = (pageNum < totalPages && data.length > 0) ? String(pageNum + 1) : "";
    return Response.success(data, next);
}
