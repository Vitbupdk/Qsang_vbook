// gen.js — list script dung chung cho tab trang chu, xep hang, the loai va tim tac gia
// (Astro SSR HTML /tim-truyen, /xep-hang, /the-loai).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

load("config.js");
load("rate-limit.js");

function buildListUrl(input, curPage) {
    if (!input) return BASE_URL + "/tim-truyen?sort=update&page=" + curPage;
    if (input.indexOf("/") < 0 && input.indexOf("http") < 0) {
        return BASE_URL + "/tim-truyen?q=" + encodeURIComponent(input) + "&page=" + curPage;
    }
    var url = normalizeUrl(input);
    if (url.indexOf("/api/search-novels") >= 0) {
        var km = url.match(/[?&]keyword=([^&]+)/i);
        var kw = km ? decodeURIComponent(km[1]) : "";
        return BASE_URL + "/tim-truyen?q=" + encodeURIComponent(kw) + "&page=" + curPage;
    }
    if (url.indexOf("page=") >= 0) {
        return url.replace(/([?&])page=\d+/i, "$1page=" + curPage);
    }
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "page=" + curPage;
}

function execute(url, page) {
    var curPage = parseInt(page || "1", 10);
    if (isNaN(curPage) || curPage < 1) curPage = 1;
    var input = String(url || "").trim();
    var targetUrl = buildListUrl(input, curPage);

    var res = fetchPage(targetUrl);
    if (!res || !res.ok) {
        if (res && (res.status === 429 || res.status === 405)) {
            return Response.error(rateLimitErrorMessage("Web Truyện Dịch", pacedHostOf(targetUrl), cooldownRemainingMs(pacedHostOf(targetUrl))));
        }
        if (res && res.status === 403) {
            return Response.error("Danh sách truyện bị Cloudflare chặn (HTTP 403). Mở trang nguồn trong app rồi thử lại.");
        }
        if (res && res.status) return Response.error("Không tải được danh sách (HTTP " + res.status + ").");
        return Response.error("Không tải được danh sách (lỗi mạng).");
    }

    var doc = res.html();
    if (!doc) return Response.success([]);
    var out = parseSsrListDoc(doc, doc.html() + "", curPage);
    return Response.success(out.books, out.nextPage);
}
