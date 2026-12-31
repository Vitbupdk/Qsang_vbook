load("config.js");

function execute(key, page) {
    key = shTrim(key);
    if (!key) return Response.success([], "");
    page = page || "1";
    // Bare short keywords can trigger Sohu's recommendation feed; quote the phrase.
    var keyword = key.length <= 2 ? '"' + key + '"' : key;
    var requestId = String(new Date().getTime()) + "sh" + Math.floor(Math.random() * 10);
    var payload = {
        pvId: requestId,
        pageId: requestId,
        mainContent: { productId: 1163, productType: 13, secureScore: 100, categoryId: 47 },
        resourceList: [{
            tplCompKey: "news-list",
            content: {
                productId: "20001", productType: "107", page: page, size: "10",
                spm: "smpc.csrpage.news-list", requestId: requestId
            },
            context: { keyword: keyword, terminalType: "pc", domain: "sohu", queryType: "outside" }
        }]
    };
    var res = shFetch("https://odin.sohu.com/odin/api/search/blockdata", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Referer": "https://search.sohu.com/" },
        body: JSON.stringify(payload)
    });
    if (!res || !res.ok) return Response.error("Cannot search: " + (res ? res.status : ""));
    var json;
    try {
        json = res.json();
    } catch (error) {
        return Response.error("API tìm kiếm Sohu không trả JSON hợp lệ.");
    }
    var block = json && json.data ? json.data["news-list"] : null;
    if (!json || json.code !== 0 || !block || !Array.isArray(block.list)) {
        return Response.error("API tìm kiếm Sohu trả dữ liệu không hợp lệ.");
    }
    var items = (Array.isArray(block.fixed) ? block.fixed : []).concat(block.list);
    var data = [];
    var seen = {};
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var link = shCleanUrl(item.url || "");
        shPushArticle(data, seen, item.title, link, shImageUrl(item.cover || item.bigCover || ""), item.brief || "", "");
        if (seen[link]) {
            seen[link].author = shTrim(item.authorName);
            seen[link].time = shTrim(item.postTime);
        }
    }
    var next = block.list.length >= 10 && data.length ? String(parseInt(page, 10) + 1) : "";
    return Response.success(data, next);
}
