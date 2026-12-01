// search.js — tim kiem theo tu khoa + renderer danh sach cho tab
// home/genre. Query bat dau bang "/" hoac "http" thi coi la duong dan
// danh sach cua API, khong phai tu khoa. Phan trang theo totalPages cua
// API (next = "" khi het). Ket qua LUON loc ve 23 categoryId duoc phep
// (xem file helper.js) — ke ca khi tim kiem tra ve muc bi cam.
//
// Tai len: file config.js, file rate-limit.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    query = query || "";
    page = page || "1";

    var url = "";
    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        // Duyet tab: query la duong dan danh sach cua API hoac URL day du.
        // Duong dan "/api/v1/..." goi qua host API (API_BASE_URL); URL day
        // du giu nguyen.
        url = query.indexOf("http") === 0 ? query : API_BASE_URL + query;
    } else {
        // Tu khoa: /api/v1/videos/search?q=
        if (!query) return Response.error("Nhập từ khóa để tìm kiếm.");
        url = API_BASE_URL + "/api/v1/videos/search?q=" + encodeURIComponent(query);
    }
    url = apiPagedUrl(url, page);
    if (url.indexOf("size=") === -1) {
        url += (url.indexOf("?") === -1 ? "?" : "&") + "size=" + PAGE_SIZE;
    }

    var json = fetchJson(url, 0);
    if (!json) return Response.error("Không tải được kết quả tìm kiếm: " + url);

    // Danh sach phim ngan (tab Phim ngan): parse rieng, khong loc category.
    var parsed = url.indexOf("/short-dramas") !== -1 ? dramaListItems(json) : listItems(json);
    if (parsed.items.length === 0) return Response.success([], "");
    return Response.success(parsed.items, parsed.next);
}
