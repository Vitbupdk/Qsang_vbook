load("config.js");

function execute(input, page) {
    var response = fetch(normalizeUrl(page || input), {
        headers: HEADERS
    });
    if (response.ok) {
        var doc = response.html();
        var booksList = doc.select(".mybox .newbox ul li");
        var next = doc.select(".next").first().attr("href");
        var books = [];
        booksList.forEach(function (book) {
            books.push({
                name: book.select(".newnav h3 a").text().trim(),
                link: book.select(".newnav h3 a").attr("href"),
                cover: book.select("img").attr("data-src"),
                description: book.select(".ellipsis_2").text().trim(),
                host: BASE_URL // Ensure BASE_URL is defined
            });
        });
        if (!books.length) return loadError("truyện cùng tác giả");
        return Response.success(books, next);
    }
    return loadError("truyện cùng tác giả", response.status);
}
