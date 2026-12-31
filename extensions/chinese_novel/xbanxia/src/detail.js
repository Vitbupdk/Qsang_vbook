load("config.js");
function execute(url) {
    var loaded = fetchDocument(url);
    if (loaded.error) return Response.error(loaded.error);
    var doc = loaded.doc;
    var name = doc.select(".book-describe h1").text();
    if (!name) return Response.error("Không tìm thấy thông tin sách Xbanxia.");
    var paragraphs = doc.select(".book-describe > p");
    var author = paragraphs.size() ? paragraphs.get(0).text().replace(/^.*?[︰：:]\s*/, "") : "";
    var details = [];
    for (var index = 1; index < paragraphs.size() && index < 5; index++) {
        details.push(paragraphs.get(index).text());
    }
    return Response.success({
        url: normalizeUrl(url),
        type: "novel",
        format: "novel",
        name: name,
        cover: bookCover(doc.select(".book-img")),
        author: author,
        description: doc.select(".describe-html p").first() ? doc.select(".describe-html p").first().html() : "",
        detail: details.join("<br>"),
        ongoing: !/完本|完結|完结/.test(paragraphs.size() > 2 ? paragraphs.get(2).text() : ""),
        host: BASE_URL
    });
}
