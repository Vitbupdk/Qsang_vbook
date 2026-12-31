load('config.js');
function execute(key) {
    var response = fetch(BASE_URL + '/i/sor.aspx?key=' + encodeURIComponent(key));
    if (!response || !response.ok) return Response.error("Không thể tìm kiếm");
    var doc = response.html();
    var el = doc.select(".container .item")
    var data = [];
    for (var i = 0; i < el.size(); i++) {
        var e = el.get(i);
        data.push({
            name: e.select("div.item > div > h3 > a").first().text(),
            link: absoluteUrl(e.select(".item a").first().attr("href")),
            cover: absoluteUrl(e.select(".item img").first().attr("src")),
            description: e.select("div.item > div > p:nth-child(3)").first().text(),
            host: BASE_URL
        })
    }
    return Response.success(data)
}
