// search.js — tim kiem theo tu khoa va renderer danh sach cho tab
// home/genre cua Gimy (aigm.tv).
//
// - Tu khoa: site co o tim kiem tich hop (xac minh qua bai viet huong
//   dan Gimy), nhung duong dan endpoint chua xac minh duoc tu VM vi
//   Cloudflare chan moi fetch tu IP may chu (403, 05/12/2026). Code thu
//   lan luot cac dang endpoint pho bien, lay dang nao tra ve it nhat
//   mot link /play/ that; neu tat ca deu khong tra ket qua thi bao loi
//   tieng Viet ro rang chu khong tra du lieu gia. Device test (R2.5)
//   phai xac nhan dang nao thang — sau do rut gon danh sach nay chi
//   con dang dung.
// - Duong dan (tab home/genre): tai thang trang danh sach do, phan
//   trang kieu ?page=N.
// Nap: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(query, page) {
    query = String(query === undefined || query === null ? "" : query);
    page = String(page === undefined || page === null || page === "" ? "1" : page);
    var pageNum = parseInt(page, 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;

    // Duyet tab / chuyen muc: query la duong dan hoac URL day du.
    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        var url = query.indexOf("http") === 0 ? normalizeUrl(query) : BASE_URL + query;
        url = pageUrl(url, pageNum);
        rateLimitDelay(siteOrigin(), 400, 1000);
        var listDoc = fetchDocWithFallback(url, MIRROR_LIST);
        if (!listDoc) return Response.error("Không tải được danh sách phim: " + url);
        var parsed = parseListDoc(listDoc, pageNum);
        if (parsed.items.length === 0) return Response.success([], "");
        return Response.success(parsed.items, parsed.next);
    }

    // Tim kiem theo tu khoa.
    if (!query) return Response.error("Nhập từ khóa để tìm kiếm");
    var enc = encodeURIComponent(query);
    var candidates = [
        BASE_URL + "/search?wd=" + enc,
        BASE_URL + "/search?keyword=" + enc,
        BASE_URL + "/search/" + enc,
        BASE_URL + "/search?query=" + enc
    ];
    var c = 0;
    for (c = 0; c < candidates.length; c++) {
        var tryUrl = pageUrl(candidates[c], pageNum);
        rateLimitDelay(siteOrigin(), 400, 1000);
        var doc = null;
        try { doc = fetchDocWithFallback(tryUrl, MIRROR_LIST); } catch (e) { doc = null; }
        if (!doc) continue;
        var found = parseListDoc(doc, pageNum);
        if (found.items.length > 0) return Response.success(found.items, found.next);
    }
    return Response.error("Không tìm thấy \"" + query + "\" trên Gimy — site có thể đã đổi đường dẫn tìm kiếm, hãy thử mở trang chủ rồi chọn phim.");
}
