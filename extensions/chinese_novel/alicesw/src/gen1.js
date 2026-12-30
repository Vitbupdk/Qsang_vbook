// gen1.js — bang xep hang (/rankings?tab=...) va danh sach API (/api/v1/search?sort=...) cua alicesw.
//
// - Trang /rankings SSR stream du lieu vao <div hidden id="S:4"> voi
//   cac the <article class="book-feature"> (12 muc, khong phan trang qua URL).
// - Endpoint /api/v1/search?sort=... tra JSON co phan trang 20 muc/trang.
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function execute(url, page) {
    url = safeString(url) || "/rankings?tab=18&period=week";
    if (!page) page = "1";

    if (url.indexOf("/api/v1/") === 0) {
        var sep = url.indexOf("?") !== -1 ? "&" : "?";
        var apiUrl = BASE_URL + url + sep + "page=" + encodeURIComponent(page) + "&page_size=20";
        var apiRes = fetchPage(apiUrl);
        if (!apiRes.ok) return Response.error("Không tải được danh sách (HTTP " + apiRes.status + ")");
        var json = parseJsonResponse(apiRes);
        if (!json || !json.data) return Response.error("Không đọc được dữ liệu danh sách");
        var apiItems = mapSearchItems(json.data.items);
        var pageNum = parseInt(page, 10) || 1;
        var totalPages = parseInt(json.data.total_pages, 10) || 1;
        var next = (pageNum < totalPages && apiItems.length > 0) ? String(pageNum + 1) : "";
        return Response.success(apiItems, next);
    }

    var response = fetchPage(buildAbsoluteUrl(url));
    if (!response.ok) return Response.error("Không tải được bảng xếp hạng (HTTP " + response.status + ")");
    var doc = response.html();
    var data = [];
    var seen = {};
    var items = doc.select("article.book-feature");
    for (var i = 0; i < items.size(); i++) {
        var e = items.get(i);
        var linkEl = safeFirst(e.select("a.book-feature__link"));
        if (!linkEl) linkEl = safeFirst(e.select("a[href*='/books/']"));
        if (!linkEl) continue;
        var href = safeString(linkEl.attr("href"));
        if (!href || seen[href]) continue;
        seen[href] = true;

        var titleEl = safeFirst(e.select("h3"));
        var name = titleEl ? cleanText(titleEl.text()) : "";
        if (!name) continue;

        var authorEl = safeFirst(e.select(".book-feature__author"));
        var author = authorEl ? cleanText(authorEl.text()).replace(/^作者[：:]\s*/, "") : "";
        var metaEl = safeFirst(e.select(".book-feature__meta"));
        var meta = metaEl ? cleanText(metaEl.text()) : "";
        var descParts = [];
        if (author) descParts.push(author);
        if (meta) descParts.push(meta);

        var coverEl = safeFirst(e.select("img"));
        var cover = coverEl ? resolveCoverUrl(coverEl.attr("src")) : "";

        var entry = {
            name: name,
            link: href,
            description: descParts.join(" · "),
            host: BASE_URL
        };
        if (cover) entry.cover = cover;
        data.push(entry);
    }
    if (data.length === 0) return Response.error("Không đọc được danh sách bảng xếp hạng");
    return Response.success(data, "");
}
