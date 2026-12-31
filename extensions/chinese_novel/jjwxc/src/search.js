load("auth.js");
load("crypto.js");
load("discovery.js");

function execute(key, page, filters) {
    var options;
    try { options = JSON.parse(filters || "{}") || {}; } catch (e) { options = {}; }
    var field = /^[12456]$/.test(options.field) ? String(options.field) : "1";
    var genre = /^(言情|纯爱|百合|无CP|多元)$/.test(options.genre) ? options.genre : "";
    var legacy = /^old:/.test(page);
    page = Math.max(1, parseInt(String(page || "").replace(/^old:/, ""), 10) || 1);

    // keywordSearch ignores xx. Skip sparse pages but bound requests per invocation.
    for (var i = 0; i < 5; i++, page++) {
        var data = null;
        if (!legacy) {
            data = jjSearch526("keywordSearch", {
                versionCode: "526", keyword: String(key || ""), type: field, page: String(page),
                token: jjToken(), orderType: "8", sortMode: "DESC", filterFav: "0"
            });
            if (page === 1 && (!data || !data.items.length)) legacy = true;
        }
        if (legacy) data = legacySearch(key, page, field);
        if (!data) return Response.error("搜索失败，请稍后重试。");
        var matches = data.items;
        if (genre) {
            matches = data.items.filter(function (item) {
                var category = String(item.novelClass || item.novelclass || "");
                return category.split("-").indexOf(genre) !== -1;
            });
        }
        if (matches.length || !jjHasMore(data, page) || i === 4) {
            return jjSearchPage(data, page, legacy ? "old:" : "", matches);
        }
    }
}

function legacySearch(key, page, field) {
    var url = "https://android.jjwxc.net/androidapi/search" +
        "?versionCode=191" +
        "&keyword=" + encodeURIComponent(key || "") +
        "&type=" + (field || "1") +
        "&page=" + encodeURIComponent(page) +
        "&searchType=8" +
        "&sortMode=DESC";

    var response = fetch(url, {
        headers: {
            "User-Agent": "okhttp/3.12.1",
            "versionCode": "486",
            "source": "android"
        }
    });

    if (!response || !response.ok) return null;
    try {
        var json = response.json();
        return json && Array.isArray(json.items) ? json : null;
    } catch (e) { return null; }
}
