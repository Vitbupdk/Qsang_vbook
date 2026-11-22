// detail.js — thong tin chi tiet mot bo short drama tren 91成人短剧.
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
    if (!doc) return Response.error("Không tải được trang phim: " + url);

    var series = extractSeriesJsonLd(doc);

    var name = "";
    if (series && series.name) name = cleanText(series.name);
    if (!name) {
        var h1 = safeFirst(doc.select("h1"));
        if (h1 !== null) name = cleanText(h1.text());
    }
    if (!name) {
        var ogTitle = safeFirst(doc.select("meta[property=og:title]"));
        if (ogTitle !== null) name = cleanText(ogTitle.attr("content"));
    }
    name = name.replace(/\s*-\s*成人短剧.*$/i, "").replace(/\s*\|.*$/i, "").trim();
    if (!name) return Response.error("Không đọc được tên phim: " + url);

    var cover = "";
    var ogImg = safeFirst(doc.select("meta[property=og:image]"));
    if (ogImg !== null) cover = unwrapCover(ogImg.attr("content"));

    var desc = "";
    if (series && series.description) desc = cleanText(series.description);
    if (!desc) {
        var ogDesc = safeFirst(doc.select("meta[property=og:description], meta[name=description]"));
        if (ogDesc !== null) desc = cleanText(ogDesc.attr("content"));
    }

    // dl.work-meta gom tung cap dt/dd trong 1 <div> (HTML5 dl grouping) —
    // khong dung nextElementSibling (runtime chi mo mot so method cua jsoup)
    // ma lay 2 danh sach dt / dd song song theo thu tu.
    var infoMap = {};
    var dts = doc.select("dl.work-meta dt");
    var dds = doc.select("dl.work-meta dd");
    var i = 0;
    var n = dts.size() < dds.size() ? dts.size() : dds.size();
    for (i = 0; i < n; i++) {
        var label = cleanText(dts.get(i).text());
        var value = cleanText(dds.get(i).text());
        if (label && value) infoMap[label] = value;
    }
    var status = infoMap["状态"] || "";
    var epCount = infoMap["集数"] || "";
    var views = infoMap["热度"] || "";
    var published = infoMap["发布"] || "";
    var updated = infoMap["更新"] || "";

    var detailParts = [];
    if (status) detailParts.push("Tình trạng: " + status);
    if (epCount) detailParts.push("Số tập: " + epCount);
    if (views) detailParts.push("Lượt xem: " + views);
    if (published) detailParts.push("Phát hành: " + published);
    if (updated) detailParts.push("Cập nhật: " + updated);

    var genres = [];
    var seen = {};
    var cats = doc.select("a[href^=\"/biaoqian/\"]");
    for (i = 0; i < cats.size(); i++) {
        var a = cats.get(i);
        var t = cleanText(a.text());
        var href = String(a.attr("href") || "");
        if (!t || !href) continue;
        // Bo link muc luc tag (/biaoqian, khong co slug) — khong phai the loai.
        if (href.replace(/\/+$/, "") === "/biaoqian") continue;
        var link = absUrl(href).replace(/\/+$/, "");
        if (seen[link]) continue;
        seen[link] = true;
        genres.push({ title: t, input: link, script: "search.js" });
    }

    var ongoing = status.indexOf("完结") === -1;

    return Response.success({
        name: name,
        author: "91成人短剧",
        cover: cover,
        description: desc,
        detail: detailParts.join(" - "),
        url: url,
        type: "video",
        format: "series",
        ongoing: ongoing,
        genres: genres
    });
}
