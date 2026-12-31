// search.js — vua tim kiem tu khoa vua duyet danh sach/the loai (clean-room MIT).
load("config.js");
load("config-helpers.js");
load("rate-limit.js");

function execute(query, page) {
    var q = String(query || "").replace(/^\s+|\s+$/g, "");
    var pageNum = parseInt(String(page || "1"), 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;

    var url;
    if (!q) {
        url = buildPagedUrl("/moi-cap-nhat.html", pageNum);
    } else if (q.indexOf("/") === 0 || q.indexOf("http") === 0) {
        url = buildPagedUrl(q, pageNum);
    } else {
        url = buildPagedUrl("/?s=" + encodeURIComponent(q), pageNum);
    }

    var out = pacedFetch(url, { timeout: 25000 });
    if (!out.ok || !out.res) {
        if (out.status === 405 || out.status === 429) {
            return Response.error(rateLimitErrorMessage(out.status, url));
        }
        return Response.error("Không tải được danh sách Zing Audio (HTTP " + out.status + ").");
    }
    var doc = out.res.html();
    var items = parseZingCards(doc);
    var next = hasNextPage(doc, pageNum) ? String(pageNum + 1) : "";
    return Response.success(items, next);
}
