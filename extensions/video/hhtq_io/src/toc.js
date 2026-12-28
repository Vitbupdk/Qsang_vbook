// toc.js — muc luc cac tap cua mot phim tren hoathinhthuyetminh.cc.
// Doc danh sach tap tu #halim-list-server li.halim-episode a, gom trung tap
// giua cac server (Vietsub / Thuyet minh) va sap xep tang dan tu Tap 1.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = toDetailUrl(normalizeUrl(url));
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(url, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được danh sách tập: " + url);

    var epLinks = doc.select("#halim-list-server li.halim-episode a[href], li.halim-episode a[href]");
    var byKey = {};
    var list = [];
    var i = 0;
    for (i = 0; i < epLinks.size(); i++) {
        var a = epLinks.get(i);
        var href = String(a.attr("href") || "");
        if (!href || href.charAt(0) === "#") continue;
        var cleanHref = absUrl(href).split("?")[0];
        var span = safeFirst(a.select("span"));
        var epSlug = span !== null ? String(span.attr("data-episode-slug") || "") : "";
        var rawLabel = cleanText(a.attr("title")) || cleanText(a.text()) || epSlug;
        var num = episodeNumber(epSlug) || episodeNumber(rawLabel) || episodeNumber(cleanHref);
        var key = epSlug ? epSlug.toLowerCase() : (num > 0 ? String(num) : cleanHref);
        if (byKey[key]) continue;
        byKey[key] = true;
        var title = num > 0 ? ("Tập " + num) : (rawLabel || "Tập Full");
        list.push({ num: num, order: i, name: title, url: cleanHref });
    }

    if (list.length === 0) return Response.error("Phim này chưa có tập nào: " + url);

    list.sort(function (x, y) {
        if (x.num > 0 && y.num > 0 && x.num !== y.num) return x.num - y.num;
        return y.order - x.order;
    });

    var chapters = [];
    for (i = 0; i < list.length; i++) {
        chapters.push({
            name: list[i].name,
            url: list[i].url,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(chapters);
}
