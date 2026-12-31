load("config.js");

function execute(key, page) {
    page = page || "1";
    var url = BASE_URL + "/modules/article/search_t.php?charset=utf-8&searchkey=" + encodeURIComponent(key || "") + "&Submit=&page=" + page;
    var loaded = fetchDocument(url);
    if (loaded.error) return Response.error(loaded.error);
    var doc = loaded.doc;
    if (doc.select(".book-describe h1").size()) {
        var bookUrl = doc.select("meta[property=og:url]").attr("content");
        if (!bookUrl) bookUrl = doc.select(".book-list a[href*=/books/]").attr("href").replace(/(\/books\/\d+)\/[^/]+$/, "$1.html");
        if (!bookUrl) return Response.error("Không tìm thấy đường dẫn sách Xbanxia.");
        return Response.success([{
            name: doc.select(".book-describe h1").text(),
            link: normalizeUrl(bookUrl),
            cover: bookCover(doc.select(".book-img")),
            description: doc.select(".book-describe > p").first().text(),
            host: BASE_URL
        }], "");
    }
    if (!doc.select(".pop-books2").size()) return Response.error("Không tìm thấy danh sách kết quả Xbanxia.");
    var books = parseBooks(doc);
    return Response.success(books, books.length ? nextPage(doc, page) : "");
}
