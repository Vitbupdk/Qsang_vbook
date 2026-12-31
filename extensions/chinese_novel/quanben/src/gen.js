load('config.js');
function execute(input, page) {
    var url = /^https?:\/\//.test(page || "") ? page : normalizeUrl(String(input).replace("{0}", page || "1"));
    var host = sourceHost(url);
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html(), data = [];
    doc.select("div.list2, .pic_txt_list").forEach(function (e) {
        var a = e.select("h3 a");
        if (!a.size()) return;
        e.select(".description .read_ico").remove();
        var cover = e.select("img").attr("src");
        if (cover.indexOf("//") === 0) cover = "https:" + cover;
        else if (cover && !/^https?:/.test(cover)) cover = "https://img.c0m.io" + (cover.charAt(0) === "/" ? "" : "/") + cover;
        data.push({ name: a.text(), link: host + a.attr("href"), cover: cover, description: e.select("p").text(), host: host });
    });
    var next = doc.select("a[rel=next], #page_next a").attr("href");
    if (next && !/^https?:/.test(next)) next = host + next;
    return Response.success(data, next || "");
}
