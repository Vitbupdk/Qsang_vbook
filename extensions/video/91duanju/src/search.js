// search.js — tim kiem tu khoa va renderer danh sach cho tab home/genre
// cua 91成人短剧 (bizqnorh.com).
// - Tu khoa: /search/<tu-khoa>/ (ket qua tron nhieu loai — chi lay link
//   /duanju/); phan trang /search/<tu-khoa>/page/N/.
// - Duong dan /duanju/ (moi nhat / hot nhat): dung API fragment cua site
//   /api/list/fragment?scope=category&key=duanju&sort=new|hot&page=N
//   (tra ve doan HTML grid card, can header X-Requested-With: fetch).
// - Duong dan khac (/biaoqian/<slug>/ ...): tai trang day du, phan trang
//   kieu /page/N/.
// Tai len: file config.js, file config-helpers.js, file fetch-helpers.js,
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
    if (!query) return Response.error("Nhập từ khóa để tìm kiếm");
    var pageNum = parseInt(page, 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;

    var useFragment = false;
    var sort = "new";
    var url = "";

    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        var path = query.indexOf("http") === 0 ? normalizeUrl(query) : query;
        var pathOnly = path.replace(/^https?:\/\/[^\/]+/i, "");
        var qIdx = pathOnly.indexOf("?");
        var pathNoQuery = qIdx !== -1 ? pathOnly.substring(0, qIdx) : pathOnly;
        if (pathNoQuery.replace(/\/+$/, "") === "/duanju" || pathNoQuery.indexOf("/duanju/page/") === 0) {
            useFragment = true;
            if (path.indexOf("sort=hot") !== -1) sort = "hot";
            var pm = pathNoQuery.match(/\/duanju\/page\/(\d+)/);
            if (pm) pageNum = parseInt(pm[1], 10);
            url = BASE_URL + "/api/list/fragment?scope=category&key=duanju&sort=" + sort + "&page=" + pageNum;
        } else {
            url = pageUrl(BASE_URL + pathNoQuery, pageNum);
        }
    } else {
        url = BASE_URL + "/search/" + encodeURIComponent(query) + "/";
        if (pageNum > 1) url = pageUrl(url, pageNum);
    }

    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = null;
    if (useFragment) {
        var r = null;
        try {
            r = pacedFetch(url, {
                headers: { "X-Requested-With": "fetch" },
                referer: BASE_URL + "/duanju/",
                timeout: 30000
            });
        } catch (e) {
            r = null;
        }
        if (!r || !r.ok || !r.res) return Response.error("Không tải được danh sách phim: " + url);
        doc = docFromResponse(r.res, url);
    } else {
        doc = fetchDocWithFallback(url, MIRROR_LIST);
    }
    if (!doc) return Response.error("Không tải được danh sách phim: " + url);

    var parsed = parseListDoc(doc, String(pageNum));
    if (parsed.items.length === 0) return Response.success([], "");
    var next = parsed.next;
    if (useFragment) next = String(pageNum + 1);
    return Response.success(parsed.items, next);
}
