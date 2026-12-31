load('config.js');
function execute(url) {
    url = normalizeUrl(url).replace(/\/?$/, "/");
    var host = sourceHost(url);
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    var five = /quanben5\.com/.test(host);
    var info = doc.select(five ? ".pic_txt_list" : "div.list2").first();
    if (!info) return Response.error("Không tìm thấy thông tin truyện.");
    var name = five ? info.select("h3").text() : doc.select("span[itemprop=name]").text();
    if (!name) return Response.error("Không tìm thấy thông tin truyện.");
    var cover = info.select("img").attr("src");
    if (cover.indexOf("//") === 0) cover = "https:" + cover;
    else if (cover && !/^https?:/.test(cover)) cover = "https://img.c0m.io" + (cover.charAt(0) === "/" ? "" : "/") + cover;
    var detail = info.select("p").text();
    return Response.success({
        url: url, type: "novel", format: "novel",
        name: name, cover: cover,
        author: five ? info.select(".author").text() : doc.select("span[itemprop=author]").text(),
        description: doc.select(five ? ".wrapper > .box > .description" : "div[itemprop=description]").text(),
        detail: detail, ongoing: !/状态[:：]\s*完结/.test(detail), host: host
    });
}
