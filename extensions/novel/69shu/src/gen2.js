load("config.js");

function execute(url, page) {
    page = page ? page + "" : "1";
    var path = (url || "") + "";
    var absoluteMatch = path.match(/^https?:\/\/[^/]+(\/.*)$/i);
    if (absoluteMatch) path = absoluteMatch[1];
    var tagIndex = path.indexOf("/tag/");
    if (tagIndex >= 0) path = path.substring(tagIndex + 4);
    if (path.charAt(0) !== "/") path = "/" + path;
    if (path.charAt(path.length - 1) !== "/") path += "/";
    var fullUrl = BASE_URL + "/tag" + path;
    if (page !== "1") fullUrl += page + "/";
    var response = fetch(fullUrl, { headers: HEADERS });
    if (!response.ok) return loadError("thẻ truyện", response.status);
    var html = response.text("gbk") + "";
    var data = [];
    var sectionMatch = html.match(/<ul[^>]+id=["']article_list_content["'][^>]*>([\s\S]*?)<\/ul>/i);
    var section = sectionMatch ? sectionMatch[1] : "";
    var itemPattern = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    var itemMatch;
    while ((itemMatch = itemPattern.exec(section)) !== null) {
        var itemHtml = itemMatch[1];
        var titleMatch = itemHtml.match(/<h3[^>]*>\s*<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
        var link = titleMatch ? titleMatch[1].trim() : "";
        var name = titleMatch ? Html.parse("<span>" + titleMatch[2] + "</span>").text().trim() : "";
        if (!link || !name) continue;
        var coverMatch = itemHtml.match(/<img[^>]+data-src=["']([^"']+)["']/i);
        var cover = coverMatch ? coverMatch[1].trim() : "";
        var idMatch = link.match(/\/(?:book|b)\/(\d+)\.htm/);
        var id = idMatch ? idMatch[1] : "";
        if (!cover && id) cover = CDN_URL + "/files/article/image/" + Math.floor(Number(id) / 1000) + "/" + id + "/" + id + "s.jpg";
        var authorMatch = itemHtml.match(/<div[^>]+class=["'][^"']*labelbox[^"']*["'][^>]*>[\s\S]*?<label[^>]*>([\s\S]*?)<\/label>/i);
        var lastMatch = itemHtml.match(/<div[^>]+class=["'][^"']*zxzj[^"']*["'][^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i);
        var author = authorMatch ? Html.parse("<span>" + authorMatch[1] + "</span>").text().trim() : "";
        var last = lastMatch ? Html.parse("<span>" + lastMatch[1] + "</span>").text().replace("最近章节", "").trim() : "";
        var description = author;
        if (last) description += (description ? " · " : "") + last;
        data.push({ name: name, link: link, cover: cover, description: description, host: BASE_URL });
    }
    if (!data.length) return Response.error("Không tìm thấy truyện trong tag: " + fullUrl);
    var nextMatch = html.match(/<a[^>]+href=["'][^"']+\/(\d+)\/["'][^>]+class=["'][^"']*\bnext\b[^"']*["']/i);
    var next = nextMatch ? nextMatch[1] : "";
    return Response.success(data, next);
}
