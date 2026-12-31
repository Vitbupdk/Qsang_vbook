load("config.js");

function execute(url) {
    var target = normalizeUrl(url).replace("/xem-phim/", "/chi-tiet-phim/");
    var res = fetch(target, { timeout: 25000, headers: TTH_HEADERS });
    if (!res || !res.ok) {
        return Response.error("Không tải được chi tiết phim (HTTP " + (res ? res.status : 0) + ").");
    }
    var html = res.text();
    var doc = Html.parse(html);

    var name = "";
    var h1s = doc.select("h1");
    if (h1s.size() > 0) name = cleanText(h1s.first().text());
    if (!name) {
        var ogTitle = doc.select('meta[property="og:title"]');
        if (ogTitle.size() > 0) name = cleanText(ogTitle.first().attr("content")).replace(/\s*[-|].*$/, "");
    }
    if (!name) return Response.error("Không tìm thấy tiêu đề phim.");

    var cover = "";
    var posterImgs = doc.select(".tp-detail__poster img");
    if (posterImgs.size() > 0) cover = absUrl(posterImgs.first().attr("src"));
    if (!cover) {
        var ogImg = doc.select('meta[property="og:image"]');
        if (ogImg.size() > 0) cover = absUrl(ogImg.first().attr("content"));
    }

    var desc = "";
    var descEls = doc.select(".tp-detail__desc");
    if (descEls.size() > 0) desc = cleanText(descEls.first().text());
    if (!desc) {
        var metaDesc = doc.select('meta[name="description"]');
        if (metaDesc.size() > 0) desc = cleanText(metaDesc.first().attr("content"));
    }

    var detailLines = [];
    var origs = doc.select("p.tp-orig-title");
    for (var i = 0; i < origs.size(); i++) {
        var t = cleanText(origs.get(i).text());
        if (t) detailLines.push(t);
    }
    var tagSpans = doc.select(".tp-tags span");
    var tags = [];
    for (var j = 0; j < tagSpans.size(); j++) {
        var tg = cleanText(tagSpans.get(j).text());
        if (tg && tags.indexOf(tg) === -1) tags.push(tg);
    }
    if (tags.length > 0) detailLines.push(tags.join(" · "));

    var genres = [];
    var gSeen = {};
    var gLinks = doc.select('.tp-detail__info a[href^="/"]');
    for (var k = 0; k < gLinks.size(); k++) {
        var ga = gLinks.get(k);
        var gh = String(ga.attr("href") || "");
        var gt = cleanText(ga.text());
        if (!gh || !gt || gh.indexOf("/xem-phim/") !== -1 || gh.indexOf("/chi-tiet-phim/") !== -1 || gh.indexOf("/dang-nhap") !== -1) continue;
        if (gSeen[gh]) continue;
        gSeen[gh] = true;
        genres.push({ title: gt, input: gh, script: "gen.js" });
    }

    var ongoing = true;
    var fullTagText = tags.join(" ").toLowerCase();
    if (fullTagText.indexOf("hoàn thành") !== -1 || fullTagText.indexOf("full") !== -1) ongoing = false;

    return Response.success({
        name: name,
        cover: cover,
        author: "Tu Tiên Hội",
        description: desc,
        detail: detailLines.join("<br>"),
        host: BASE_URL,
        ongoing: ongoing,
        genres: genres,
        type: "video",
        locale: "vi_VN"
    });
}
