// search.js — danh sach theo tab/the loai va tim kiem tren hoathinhthuyetminh.cc.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(key, page) {
    var input = String(key === undefined || key === null ? "" : key).trim();
    var pStr = String(page === undefined || page === null ? "" : page).trim();
    var p = parseInt(pStr, 10);
    if (isNaN(p) || p < 1) p = 1;

    var targetUrl = "";
    if (pStr.indexOf("http") === 0) {
        targetUrl = normalizeUrl(pStr);
    } else if (!input || input === "/") {
        targetUrl = p > 1 ? (siteOrigin() + "/page/" + p) : (siteOrigin() + "/");
    } else if (input.indexOf("http") === 0 || input.indexOf("/") === 0) {
        var base = input.indexOf("http") === 0 ? normalizeUrl(input) : (siteOrigin() + input);
        base = base.replace(/\/+$/, "");
        targetUrl = p > 1 ? (base + "/page/" + p) : base;
    } else {
        targetUrl = p > 1
            ? (siteOrigin() + "/page/" + p + "/?s=" + encodeURIComponent(input))
            : (siteOrigin() + "/?s=" + encodeURIComponent(input));
    }

    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(targetUrl, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được danh sách phim: " + targetUrl);

    var parsed = parseListPage(doc, p);
    return Response.success(parsed.items, parsed.next);
}
