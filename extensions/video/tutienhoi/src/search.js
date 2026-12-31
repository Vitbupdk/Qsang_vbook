load("config.js");

function execute(key, page) {
    var q = cleanText(key);
    if (!q) return Response.success([], "");
    var p = parseInt(page, 10);
    if (isNaN(p) || p < 1) p = 1;
    var target = BASE_URL + "/search?q=" + encodeURIComponent(q) + (p > 1 ? "&page=" + p : "");
    var res = fetch(target, { timeout: 25000, headers: TTH_HEADERS });
    if (!res || !res.ok) {
        return Response.error("Không tìm kiếm được trên Tu Tiên Hội (HTTP " + (res ? res.status : 0) + ").");
    }
    var html = res.text();
    var doc = Html.parse(html);
    var items = parseCards(doc);
    var next = items.length > 0 ? hasNextPage(doc, html, p) : "";
    return Response.success(items, next);
}
