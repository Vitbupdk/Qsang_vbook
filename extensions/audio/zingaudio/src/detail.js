// detail.js — chi tiet truyen audio tren Zing Audio (clean-room MIT).
load("config.js");
load("config-helpers.js");
load("rate-limit.js");
load("safe-first.js");

function execute(url) {
    url = stripFragment(normalizeUrl(url));
    if (!url) return Response.error("URL truyện audio không hợp lệ.");

    var out = pacedFetch(url, { timeout: 25000 });
    if (!out.ok || !out.res) {
        if (out.status === 405 || out.status === 429) {
            return Response.error(rateLimitErrorMessage(out.status, url));
        }
        return Response.error("Không tải được trang chi tiết (HTTP " + out.status + ").");
    }

    var doc = out.res.html();
    var title = cleanText(doc.select("h1.entry-title, h1.title, h1").text());
    var img = safeFirst(doc.select(".thumb img, .book-cover img, .post-thumbnail img, article img"));
    var cover = img ? toAbs(img.attr("data-src") || img.attr("src")) : "";
    var author = cleanText(doc.select("a[rel=\"author\"], a[href*=\"/tac-gia/\"], .author").text());
    var desc = doc.select(".entry-content, .story-desc, .description").html();
    var infoText = cleanText(doc.select(".info, .meta-box, .story-info").text());

    var genres = [];
    var seenGenre = {};
    doc.select("a[rel=\"category tag\"], .genres a, .breadcrumb a").forEach(function (el) {
        var href = toAbs(el.attr("href"));
        var gTitle = cleanText(el.text());
        if (!href || !gTitle || seenGenre[href] || gTitle.toLowerCase() === "trang chủ") return;
        seenGenre[href] = true;
        genres.push({ title: gTitle, input: href, script: "search.js" });
    });

    return Response.success({
        name: title || "Truyện Audio",
        author: author,
        cover: cover,
        description: desc,
        detail: infoText,
        url: url,
        type: "audio",
        format: "album",
        ongoing: infoText.toLowerCase().indexOf("full") === -1 && infoText.toLowerCase().indexOf("hoàn") === -1,
        locale: "vi_VN",
        genres: genres
    });
}
