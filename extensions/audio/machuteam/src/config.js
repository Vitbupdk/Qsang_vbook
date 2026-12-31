var BASE_URL = "https://machuteam.vn";
try {
    if (DOMAIN) BASE_URL = DOMAIN;
} catch (error) {}

function normalizeUrl(url) {
    return String(url || "").replace(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n?]+)/img, BASE_URL);
}

function absoluteUrl(url) {
    var value = String(url || "");
    if (value.indexOf("//") === 0) return "https:" + value;
    if (value.indexOf("http") === 0) return value;
    return BASE_URL + (value.indexOf("/") === 0 ? value : "/" + value);
}

function podcastItems(doc, keyword) {
    var term = String(keyword || "").toLowerCase();
    var items = [];
    doc.select(".snake-content .card").forEach(function (el) {
        var linkEl = el.select("a").first();
        if (!linkEl) return;
        var name = linkEl.select("h3").text().trim();
        if (!name || (term && name.toLowerCase().indexOf(term) === -1)) return;
        var description = linkEl.select("p").text().trim();
        items.push({
            name: name,
            cover: absoluteUrl(linkEl.select("img").attr("src")),
            link: absoluteUrl(linkEl.attr("href")),
            description: description,
            host: BASE_URL
        });
    });
    return items;
}

function pageAudioInfo(text) {
    var source = String(text || "");
    var single = source.match(/src:\s*["']([^"']+\.(?:mp3|m4a|aac|ogg|opus)(?:\?[^"']*)?)["']/i);
    return single ? absoluteUrl(single[1]) : "";
}

function chapterJson(text) {
    var source = String(text || "");
    var match = source.match(/data-chapters=(?:"([^"]*)"|'([^']*)')/i);
    if (!match) return [];
    var value = (match[1] || match[2] || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    try {
        var data = JSON.parse(value);
        return data instanceof Array ? data : [];
    } catch (e) {
        return [];
    }
}
