load('libs.js');
load('config.js');

function execute(url) {
    var book_id = bookId(url);
    if (!book_id) return Response.error("Không tìm thấy ID truyện");
    var response = fetch(normalizeUrl("/book/" + book_id + "/"), {
        headers: HEADERS
    });
    if (!response.ok) return loadError("mục lục", response.status);

    var doc = response.html('gbk');
    var data = [];

    var elems = $.QA(doc, 'div.catalog > ul > li > a:not(#bookcase)');
    elems.reverse().forEach(function (e) {
        var link = e.attr('href').trim();
        if (!link) return;

        var name = e.text().trim().replace(/^\d+\.\s*(?=第\d+章)/, "");
        var chapterUrl = normalizeUrl(link);
        var previous = data[data.length - 1];
        // Different URLs can contain the same chapter. Keep both when a comparison fails.
        if (previous && previous.name === name && /^第\d+章/.test(name)) {
            if (previous.url === chapterUrl) return;
            var body = chapterBody(previous.url);
            if (body && body === chapterBody(chapterUrl)) return;
        }

        data.push({
            name: name,
            url: chapterUrl,
            host: BASE_URL
        });
    });

    if (!data.length) return loadError("mục lục");
    return Response.success(data);
}

function chapterBody(url) {
    var response = fetch(url, { headers: HEADERS, timeout: 8000 });
    if (!response.ok) return "";
    var content = response.html("gbk").select(".txtnav");
    if (content.size() !== 1) return "";
    content.select(".txtinfo, .contentadv, .bottom-ad, #txtright, h1, script").remove();
    if (!content.text().replace(/[（(]本章完[）)]\s*$/, "").trim()) return "";
    return content.html().trim();
}
