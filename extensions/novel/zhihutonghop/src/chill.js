var CHILL_BASE = "https://doctruyenchill.com";
function chillUrl(url) {
    url = String(url || "");
    if (!url) return "";
    url = url.replace(/^(?:https?:)?\/\/(?:www\.)?doctruyenchill\.(?:net|com)(?=\/|$)/i, CHILL_BASE);
    if (/^https?:\/\//i.test(url)) return url;
    return CHILL_BASE + (url.charAt(0) === "/" ? url : "/" + url);
}
function chillItems(doc) {
    var data = [], seen = {};
    doc.select(".stories-list .story").forEach(function(item) {
        var a = item.select("a.d-inline-block").first();
        if (!a) return;
        var link = chillUrl(a.attr("href")), name = a.text().trim();
        if (!name || !link || seen[link]) return;
        seen[link] = true;
        var img = item.select("img").first();
        data.push({name: name, link: link, host: CHILL_BASE, cover: img ? chillUrl(img.attr("data-src") || img.attr("src")) : "", description: ""});
    });
    return data;
}
function chillList(url, page) {
    page = String(page || "1");
    url = chillUrl(url || "/truyen/");
    if (url.replace(/\/$/, "") === CHILL_BASE) url = CHILL_BASE + "/truyen/";
    if (page !== "1") url = url.replace(/\/page\/\d+\/?$/, "").replace(/\/$/, "") + "/page/" + page + "/";
    var res = fetch(url);
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html();
    return Response.success(chillItems(doc), doc.select("a.next.page-numbers").attr("href") ? String(parseInt(page, 10) + 1) : "");
}
function chillSearch(key, page) {
    page = String(page || "1");
    var res = fetch(CHILL_BASE + "/?s=" + encodeURIComponent(key) + "&paged=" + page);
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html();
    return Response.success(chillItems(doc), doc.select("a.next.page-numbers").attr("href") ? String(parseInt(page, 10) + 1) : "");
}
function chillDetail(url, aggregate) {
    var res = fetch(chillUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html(), genres = [], seen = {};
    doc.select(".section-single-story a[href*='/the-loai/']").forEach(function(a) {
        var href = chillUrl(a.attr("href")), title = a.text().trim();
        if (title && !seen[href]) { seen[href] = true; genres.push({title: title, input: aggregate ? "doctruyenchill|" + href : href, script: aggregate ? "gen_other.js" : "gen.js"}); }
    });
    var image = doc.select(".story-thumb img").first();
    var name = doc.select(".section-single-story .fs-3").text().trim();
    if (!name) return Response.error("Không tìm thấy tên truyện");
    return Response.success({name: name, cover: image ? chillUrl(image.attr("data-src") || image.attr("src")) : "", host: CHILL_BASE, author: doc.select(".story-terms-group a[href*='/tac-gia/']").text().trim(), description: doc.select(".story-short-desc").html(), detail: doc.select(".story-terms-group").text().trim(), genres: genres});
}
function chillToc(url) {
    var res = fetch(chillUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var data = [], seen = {};
    res.html().select(".story-chapters-list a[href*='chuong-id=']").forEach(function(a) {
        var href = chillUrl(a.attr("href"));
        if (!seen[href]) { seen[href] = true; data.push({name: a.text().trim(), url: href, host: CHILL_BASE}); }
    });
    data.sort(function(a, b) { return parseInt(a.url.match(/chuong-id=(\d+)/)[1], 10) - parseInt(b.url.match(/chuong-id=(\d+)/)[1], 10); });
    return data.length ? Response.success(data) : Response.error("Không tìm thấy chương");
}
function chillChap(url) {
    var res = fetch(chillUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var content = res.html().select(".chap-content");
    content.select("script, style, iframe, ins, .ads").remove();
    var html = content.html();
    if (!html) return Response.error("Nội dung trống");
    html = html.replace(/(^|>)([^<]*)(?=<|$)/g, function(all, prefix, text) {
        var old;
        do { old = text; text = text.replace(/([A-Za-zÀ-ỹĐđ])\s*[/_.-]+\s*([A-Za-zÀ-ỹĐđ])/g, "$1$2"); } while (text !== old);
        return prefix + text;
    });
    return Response.success(html);
}
