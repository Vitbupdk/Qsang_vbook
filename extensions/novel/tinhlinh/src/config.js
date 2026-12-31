var BASE_URL = "https://tinhlinh.com";
function absoluteUrl(url) {
    url = String(url || "").trim();
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (/^https?:\/\//i.test(url)) return url;
    return BASE_URL + (url.charAt(0) === "/" ? url : "/" + url);
}
function withPage(url, page) {
    url = absoluteUrl(url);
    page = String(page || "1");
    return /([?&])page=/.test(url) ? url.replace(/([?&])page=[^&]*/g, "$1page=" + page) : url + (url.indexOf("?") < 0 ? "?" : "&") + "page=" + page;
}
function nextPage(doc, page) {
    var current = parseInt(page || "1", 10), next = "";
    doc.select(".pagination a[href]").forEach(function(a) {
        var match = a.attr("href").match(/[?&]page=(\d+)/);
        if (match && parseInt(match[1], 10) > current) next = String(current + 1);
    });
    return next;
}
function parseBooks(doc) {
    var data = [], seen = {};
    doc.select(".story-list .media.m-b-30").forEach(function(item) {
        var a = item.select(".media-heading a").first();
        if (!a) return;
        var name = a.text().trim(), link = absoluteUrl(a.attr("href"));
        if (!name || !link || seen[link]) return;
        seen[link] = true;
        var image = item.select("img").first();
        data.push({name: name, link: link, host: BASE_URL, cover: image ? absoluteUrl(image.attr("data-src") || image.attr("src")) : "", description: item.select(".media-body p").text().trim()});
    });
    return data;
}
