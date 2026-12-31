load("config.js");

function execute(url, page) {
    var p = parseInt(page, 10);
    if (isNaN(p) || p < 1) p = 1;
    var target = normalizeUrl(url || "/phim-moi");
    if (p > 1) {
        target += (target.indexOf("?") === -1 ? "?" : "&") + "page=" + p;
    }
    var res = fetch(target, { timeout: 25000, headers: TTH_HEADERS });
    if (!res || !res.ok) {
        return Response.error("Không tải được danh sách Tu Tiên Hội (HTTP " + (res ? res.status : 0) + ").");
    }
    var html = res.text();
    var doc = Html.parse(html);
    var items = parseCards(doc);
    var next = items.length > 0 ? hasNextPage(doc, html, p) : "";
    return Response.success(items, next);
}
