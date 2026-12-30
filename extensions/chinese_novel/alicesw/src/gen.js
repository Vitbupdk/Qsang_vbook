// gen.js — danh sach truyen theo the loai (/api/v1/search?category_id=N&page=N).
// Nhan input dang "/search?category=20", "/search?category_id=20" hoac "20".
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function extractCategoryId(url) {
    var s = safeString(url);
    var m = s.match(/[?&](?:category_id|category)=(\d+)/);
    if (m) return m[1];
    m = s.match(/^(\d+)$/);
    if (m) return m[1];
    return "";
}

function execute(url, page) {
    if (!page) page = "1";
    var catId = extractCategoryId(url);
    if (!catId) return Response.error("Thiếu mã thể loại hợp lệ");
    var target = BASE_URL + "/api/v1/search?category_id=" + encodeURIComponent(catId) + "&page=" + encodeURIComponent(page) + "&page_size=20";
    var response = fetchPage(target);
    if (!response.ok) return Response.error("Không tải được danh sách thể loại (HTTP " + response.status + ")");
    var json = parseJsonResponse(response);
    if (!json || !json.data) return Response.error("Không đọc được danh sách thể loại");
    var data = mapSearchItems(json.data.items);
    var pageNum = parseInt(page, 10) || 1;
    var totalPages = parseInt(json.data.total_pages, 10) || 1;
    var next = (pageNum < totalPages && data.length > 0) ? String(pageNum + 1) : "";
    return Response.success(data, next);
}
