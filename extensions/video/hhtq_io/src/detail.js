// detail.js — thong tin chi tiet mot phim tren hoathinhthuyetminh.cc.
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
    if (!doc) return Response.error("Không tải được trang phim: " + url);

    var name = "";
    var h1 = safeFirst(doc.select("h1.entry-title, h1"));
    if (h1 !== null) name = cleanText(h1.text());
    if (!name) {
        var ogTitle = safeFirst(doc.select("meta[property=og:title]"));
        if (ogTitle !== null) name = cleanText(ogTitle.attr("content"));
    }
    name = name.replace(/\s*-\s*Hoạt Hình Thuyết Minh.*$/i, "").replace(/\s*-\s*HHTQ.*$/i, "").trim();
    if (!name) return Response.error("Không đọc được tên phim: " + url);

    var cover = "";
    var poster = safeFirst(doc.select(".hm-film-cover img, img.movie-thumb"));
    if (poster !== null) cover = unwrapCover(poster.attr("data-src") || poster.attr("src"));
    if (!cover) {
        var ogImg = safeFirst(doc.select("meta[property=og:image]"));
        if (ogImg !== null) cover = unwrapCover(ogImg.attr("content"));
    }

    var orgTitle = "";
    var orgEl = safeFirst(doc.select("p.hm-original-title, p.org_title"));
    if (orgEl !== null) orgTitle = cleanText(orgEl.text());

    var desc = "";
    var descEl = safeFirst(doc.select(".hm-full-description, .entry-content"));
    if (descEl !== null) desc = cleanText(descEl.text());
    if (!desc) {
        var ogDesc = safeFirst(doc.select("meta[name=description], meta[property=og:description]"));
        if (ogDesc !== null) desc = cleanText(ogDesc.attr("content"));
    }

    var facts = [];
    if (orgTitle) facts.push("Tên gốc: " + orgTitle);
    var factRows = doc.select("dl.hm-facts > div");
    var i = 0;
    for (i = 0; i < factRows.size(); i++) {
        var dt = safeFirst(factRows.get(i).select("dt"));
        var dd = safeFirst(factRows.get(i).select("dd"));
        if (dt !== null && dd !== null) {
            var k = cleanText(dt.text());
            var v = cleanText(dd.text());
            if (k && v) facts.push(k + ": " + v);
        }
    }

    var genres = [];
    var seenG = {};
    var gLinks = doc.select("dl.hm-facts a[href]");
    for (i = 0; i < gLinks.size(); i++) {
        var ga = gLinks.get(i);
        var gh = String(ga.attr("href") || "");
        var gt = cleanText(ga.text());
        if (!gh || !gt) continue;
        var gl = absUrl(gh);
        if (seenG[gl]) continue;
        seenG[gl] = true;
        genres.push({ title: gt, input: gl, script: "search.js" });
    }

    var statusText = cleanText(doc.select("dl.hm-facts").text()).toLowerCase();
    var ongoing = statusText.indexOf("completed") === -1 && statusText.indexOf("hoàn thành") === -1;

    return Response.success({
        name: name,
        author: orgTitle || "Hoạt Hình Thuyết Minh",
        cover: cover,
        description: desc,
        detail: facts.join(" · "),
        url: url,
        type: "video",
        format: "series",
        ongoing: ongoing,
        genres: genres
    });
}
