load("config.js");
function execute(url) {
    var res = fetch(absoluteUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html(), name = doc.select(".media-body h1").text().trim();
    if (!name) return Response.error("Không tìm thấy tên truyện");
    var genres = [], seen = {};
    doc.select(".media-body h1 + p a, .story-tags a").forEach(function(a) {
        var href = absoluteUrl(a.attr("href")), title = a.text().trim();
        var key = title.toLowerCase();
        if (title && href && !seen[key]) { seen[key] = true; genres.push({title: title, input: href, script: "gen.js"}); }
    });
    var author = doc.select('meta[property="book:author"]').attr("content"), status = doc.select(".story-stage p").text().trim();
    return Response.success({name: name, cover: absoluteUrl(doc.select(".story-thumb img").attr("src")), host: BASE_URL, author: author, description: doc.select(".para").html(), genres: genres, detail: "Tác giả: " + author + "<br>" + status, ongoing: status.indexOf("Hoàn thành") < 0});
}
