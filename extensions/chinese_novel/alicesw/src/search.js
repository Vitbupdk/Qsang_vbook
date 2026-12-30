// search.js — tim kiem truyen tren alicesw qua /api/v1/search.
// Ho tro tu khoa chuoi hoac URL /search?q=...&scope=...
// Khong co ket qua thi tra danh sach rong (khong bao loi).
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function execute(key, page) {
    key = safeString(key);
    if (!key) return Response.success([], "");
    if (!page) page = "1";

    var url = "";
    if (key.indexOf("/search") === 0 || key.indexOf("http") === 0) {
        var qMatch = key.match(/[?&]q=([^&]*)/);
        var scopeMatch = key.match(/[?&]scope=([^&]*)/);
        var qVal = qMatch ? qMatch[1] : "";
        try { qVal = decodeURIComponent(qVal); } catch (e) {}
        url = BASE_URL + "/api/v1/search?q=" + encodeURIComponent(qVal) + "&page=" + encodeURIComponent(page) + "&page_size=20";
        if (scopeMatch && scopeMatch[1]) {
            url = url + "&scope=" + encodeURIComponent(scopeMatch[1]);
        }
    } else {
        url = BASE_URL + "/api/v1/search?q=" + encodeURIComponent(key) + "&page=" + encodeURIComponent(page) + "&page_size=20";
    }

    var response = fetchPage(url);
    if (!response.ok) return Response.error("Không tìm kiếm được (HTTP " + response.status + ")");
    var json = parseJsonResponse(response);
    if (!json || !json.data) return Response.error("Không đọc được kết quả tìm kiếm");
    var data = mapSearchItems(json.data.items);
    var pageNum = parseInt(page, 10) || 1;
    var totalPages = parseInt(json.data.total_pages, 10) || 1;
    var next = (pageNum < totalPages && data.length > 0) ? String(pageNum + 1) : "";
    return Response.success(data, next);
}
