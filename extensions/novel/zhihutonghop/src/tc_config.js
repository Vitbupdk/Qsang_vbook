function tcAbsoluteUrl(url) {
    var value = (url || "") + "";
    if (!value) return "";
    value = value.replace(TC_HOST_PATTERN, TC_BASE_URL);
    if (value.indexOf("//") === 0) return "https:" + value;
    if (value.indexOf("http://") === 0 || value.indexOf("https://") === 0) return value;
    return TC_BASE_URL + (value.charAt(0) === "/" ? value : "/" + value);
}

function tcPageUrl(url, page) {
    var value = (url || "") + "";
    var p = page ? (page + "") : "1";
    value = value.replace(/([?&])page=\d+/g, "$1page=" + p);
    if (value.indexOf("page=") < 0) value += (value.indexOf("?") >= 0 ? "&" : "?") + "page=" + p;
    return value;
}

function tcParseBookGrid(doc) {
    var data = [];
    var seen = {};
    doc.select("article.book-grid").forEach(function (item) {
        var linkEl = item.select(".book-title a[href*=/truyen/]").first();
        if (!linkEl) linkEl = item.select(".book-cover a[href*=/truyen/]").first();
        if (!linkEl) return;

        var link = tcAbsoluteUrl(linkEl.attr("href") + "");
        var name = linkEl.text().trim() + "";
        if (!name) name = (item.select(".book-cover img").attr("alt") || "") + "";
        if (!link || !name || seen[link]) return;
        seen[link] = true;

        var image = item.select(".book-cover img").first();
        var cover = image ? tcAbsoluteUrl((image.attr("data-src") || image.attr("src") || "") + "") : "";
        var author = item.select(".book-author").text().trim() + "";
        var meta = item.select(".book-meta").text().trim() + "";
        var badge = item.select(".book-badge").text().trim() + "";
        var description = author;
        if (meta) description += (description ? " · " : "") + meta;

        data.push({ name: name, link: link, cover: cover, description: description, host: TC_BASE_URL, tag: badge });
    });
    return data;
}
