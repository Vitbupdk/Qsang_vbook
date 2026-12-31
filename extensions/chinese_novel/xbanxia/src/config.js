var BASE_URL = "https://www.xbanxia.cc";
try { if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/+$/, ""); } catch (error) {}

var HEADERS = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36",
    "Referer": BASE_URL + "/"
};

function absoluteUrl(url) {
    url = String(url || "");
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (/^https?:\/\//i.test(url)) return url;
    return BASE_URL + (url.charAt(0) === "/" ? "" : "/") + url;
}

function normalizeUrl(url) {
    return absoluteUrl(url).replace(/^https?:\/\/[^/]+/i, BASE_URL);
}

function fetchDocument(url) {
    var response = fetch(normalizeUrl(url), { headers: HEADERS });
    if (!response.ok) return { error: "Không tải được Xbanxia: HTTP " + response.status };
    var doc = response.html();
    if (/Just a moment|Attention Required|访问验证/i.test(doc.select("title").text()) || doc.select("#challenge-form").size()) {
        return { error: "Xbanxia yêu cầu xác minh trên trang nguồn. Hãy hoàn tất xác minh rồi thử lại." };
    }
    return { doc: doc };
}

function bookCover(element) {
    var image = element.select("img");
    var cover = image.attr("data-original") || image.attr("src");
    return /\/nocover\.jpg$/.test(cover) ? "" : absoluteUrl(cover);
}

function parseBooks(doc) {
    var books = [];
    doc.select(".pop-books2 li.pop-book2").forEach(function (element) {
        var anchor = element.select("a[href*=/books/]").last();
        if (!anchor) return;
        var name = anchor.text().trim() || anchor.attr("title");
        if (!name) return;
        books.push({
            name: name,
            link: normalizeUrl(anchor.attr("href")),
            cover: bookCover(element),
            description: element.select(".pop-intro").text(),
            host: BASE_URL
        });
    });
    return books;
}

function nextPage(doc, page) {
    var href = String(doc.select("#pagelink a.next").attr("href"));
    var match = href.match(/(?:_|[?&]page=)(\d+)(?:\.html|&|$)/);
    return match && Number(match[1]) > Number(page) ? match[1] : "";
}

function categoryList(input, page) {
    page = page || "1";
    var path = String(input || "").replace(/_(?:\d+|\{\{page\}\})(?:\.html)?$/, "_" + page + ".html");
    var loaded = fetchDocument(path);
    if (loaded.error) return Response.error(loaded.error);
    if (!loaded.doc.select(".pop-books2").size()) return Response.error("Không tìm thấy danh sách truyện Xbanxia.");
    var books = parseBooks(loaded.doc);
    return Response.success(books, books.length ? nextPage(loaded.doc, page) : "");
}
