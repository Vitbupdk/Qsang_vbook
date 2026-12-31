load("config.js");

function execute(query, page) {
    if (page && page !== "1") return Response.success([], "");
    query = bkText(query);
    if (!query) return Response.success([], "");
    var items = [];
    var direct = normalizeUrl(query);
    if (direct) {
        var slug = direct.match(/\/(?:item|vbaike)\/([^/?#]+)/);
        var title = "Baidu Baike";
        if (slug) {
            try { title = decodeURIComponent(slug[1]); } catch (decodeError) { title = slug[1]; }
        }
        bkAddItem(items, title, direct, "", "");
        return Response.success(items, "");
    }
    var json;
    var i;
    var j;
    if (query === "@hot" || query === "@knowledge") {
        json = bkJson(BASE_URL + "/lemma/api/home/module");
        if (!json) return Response.error(BAIKE_ERROR);
        if (Number(json.code) !== 0 || !json.data) return Response.error("Không lấy được danh sách mục từ Baidu Baike.");
        var groups = query === "@hot" ? json.data.hotLemma : json.data.knowledge;
        if (!Array.isArray(groups)) return Response.error("Danh sách mục từ Baidu Baike đã thay đổi cấu trúc.");
        for (i = 0; i < groups.length; i++) {
            var entries = query === "@hot" ? groups[i] : groups[i].lemmas;
            if (!Array.isArray(entries)) continue;
            for (j = 0; j < entries.length; j++) {
                var entry = entries[j];
                bkAddItem(items, entry.title, entry.link || entry.url, "", entry.abstract || entry.lemmaDesc || "");
            }
        }
    } else {
        json = bkJson(BASE_URL + "/api/searchui/suggest?enc=utf8&wd=" + encodeURIComponent(query));
        if (!json) return Response.error(BAIKE_ERROR);
        if (Number(json.errno) !== 0 || !Array.isArray(json.list)) return Response.error("Không tìm được mục từ Baidu Baike.");
        for (i = 0; i < json.list.length; i++) {
            var result = json.list[i];
            if (!result.lemmaId || !result.lemmaTitle) continue;
            bkAddItem(items, result.lemmaTitle, BASE_URL + "/item/" + encodeURIComponent(result.lemmaTitle) + "/" + result.lemmaId, result.abstractPic, result.lemmaDesc);
        }
    }
    return Response.success(items, "");
}
