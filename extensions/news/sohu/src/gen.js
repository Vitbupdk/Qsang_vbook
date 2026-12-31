load("config.js");

function execute(url, page) {
    if (page && page !== "1") return Response.success([], "");
    var res = shFetch(url, { method: "GET" });
    if (!res || !res.ok) return Response.error("Cannot load: " + (res ? res.status : ""));
    var doc = res.html();
    var data = [];
    var seen = {};

    var links = doc.select("a[href*='/a/']");
    for (var i = 0; i < links.size(); i++) {
        var a = links.get(i);
        var link = String(a.attr("href"));
        if (!shIsArticle(link)) continue;
        var img = a.select("img").first();
        var titleEl = a.select(".des, .title-text, .title, h3, h4").first();
        var title = shTrim(a.attr("title")) || (titleEl ? shTrim(titleEl.text()) : "") ||
            (img ? shTrim(img.attr("alt")) : "") || shTrim(a.text());
        var cover = img ? shImageUrl(String(img.attr("data-src"))) || shImageUrl(String(img.attr("src"))) : "";
        shPushArticle(data, seen, title, link, cover, "", "");
    }

    if (!data.length) return Response.error("Không tìm thấy bài viết Sohu trong trang chuyên mục.");

    return Response.success(data, "");
}
