// toc.js — muc luc cac tap cua mot bo short drama tren 91成人短剧.
// Danh sach tap nam trong .ep-grid, moi tap la a[href] toi trang phat
// /duanju/<id>-<slug>/<n>/, sap xep tang dan Tap 1 -> N.
// Tai len: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = toDetailUrl(url);
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(url, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được danh sách tập: " + url);

    var episodes = [];
    var seen = {};
    var links = doc.select(".ep-grid a[href]");
    var i = 0;
    for (i = 0; i < links.size(); i++) {
        var a = links.get(i);
        var href = String(a.attr("href") || "");
        if (!href) continue;
        var fullUrl = absUrl(href);
        if (seen[fullUrl]) continue;
        seen[fullUrl] = true;
        var num = parseInt(cleanText(a.text()), 10);
        episodes.push({
            k: isNaN(num) ? 0 : num,
            name: isNaN(num) ? cleanText(a.text()) : ("Tập " + num),
            url: fullUrl,
            description: "",
            lock: false,
            pay: false
        });
    }

    if (episodes.length === 0) return Response.error("Chưa có tập nào cho phim này: " + url);
    episodes.sort(function (x, y) { return x.k - y.k; });
    var out = [];
    for (i = 0; i < episodes.length; i++) {
        out.push({
            name: episodes[i].name,
            url: episodes[i].url,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(out);
}
