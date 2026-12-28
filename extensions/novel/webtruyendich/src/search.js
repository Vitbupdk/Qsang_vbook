// search.js — tim truyen qua SSR /tim-truyen?q=<kw>&page=<N> tren Web Truyen Dich.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

load("config.js");
load("rate-limit.js");

function execute(input, page) {
    var keyword = String(input || "").trim();
    if (!keyword) return Response.success([]);
    var curPage = parseInt(page || "1", 10);
    if (isNaN(curPage) || curPage < 1) curPage = 1;

    var searchUrl = BASE_URL + "/tim-truyen?q=" + encodeURIComponent(keyword) + "&page=" + curPage;
    var res = fetchPage(searchUrl);
    if (!res || !res.ok) {
        if (res && (res.status === 429 || res.status === 405)) {
            return Response.error(rateLimitErrorMessage("Web Truyện Dịch", pacedHostOf(searchUrl), cooldownRemainingMs(pacedHostOf(searchUrl))));
        }
        if (res && res.status === 403) {
            return Response.error("Tìm kiếm bị Cloudflare chặn (HTTP 403). Mở trang nguồn trong app rồi thử lại.");
        }
        if (res && res.status) return Response.error("Không tìm được truyện (HTTP " + res.status + ").");
        return Response.error("Không tìm được truyện (lỗi mạng).");
    }

    var doc = res.html();
    if (!doc) return Response.success([]);
    var out = parseSsrListDoc(doc, doc.html() + "", curPage);
    return Response.success(out.books, out.nextPage);
}
