load('config.js');
function execute(query, page) {
    query = query || "";
    page = page || "1";
    if (query.indexOf("/") === 0 || query.indexOf("http") === 0) {
        var base = query.indexOf("http") === 0 ? normalizeUrl(query) : BASE_URL + query;
        var listUrl = base + (base.indexOf("?") === -1 ? "?" : "&") + "p=" + page;
        var listResponse = fetch(listUrl, { headers: { "User-Agent": USER_AGENT } });
        if (!listResponse.ok) return Response.error("HTTP " + listResponse.status);
        var doc = listResponse.html();
        var listItems = doc.select(".lists dl").map(function (el) {
            var anchor = el.select(".l_info a").first();
            var image = el.select("img").first();
            return {
                name: anchor ? anchor.text().trim() : "",
                cover: image ? absoluteUrl(image.attr("src")) : "",
                link: anchor ? absoluteUrl(anchor.attr("href")) : "",
                description: el.select(".m_z").text().replace("音乐人：", "").trim(),
                tag: el.select(".l_rq").text().trim()
            };
        }).filter(function (item) { return item.name && item.link; });
        var hasNext = !doc.select("a:contains(下一页), a.next").isEmpty();
        return Response.success(listItems, hasNext ? (parseInt(page, 10) + 1).toString() : "");
    }

    var response = fetch(SEARCH_URL, {
        headers: { "User-Agent": USER_AGENT },
        queries: { keyword: query, sort: "1", page: page, filter: "0", type: "0" }
    });
    if (!response.ok) return Response.error("HTTP " + response.status);
    var json = response.json();
    var songs = json.list || [];
    var items = [];
    for (var i = 0; i < songs.length; i++) {
        var song = songs[i];
        items.push({
            name: cleanText(song.songName),
            cover: "",
            link: absoluteUrl(song.songurl),
            description: cleanText(song.singer || song.nickName),
            tag: cleanText(song.typeName)
        });
    }
    var info = json.pageInfo || {};
    var current = parseInt(info.cur || page, 10);
    var total = parseInt(info.totalPages || current, 10);
    return Response.success(items, current < total ? (current + 1).toString() : "");
}
