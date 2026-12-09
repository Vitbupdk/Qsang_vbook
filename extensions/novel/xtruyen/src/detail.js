// detail.js — thong tin chi tiet mot truyen tren XTruyen.
// Tieu de h1, bia .summary_image img, tac gia .author-content a,
// mo ta .summary__content, trang thai .post-status .summary-content,
// the loai .genres-content a (tro ve book.js).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('safe-first.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('challenge-handler.js');

function execute(url) {
    url = normalizeUrl(url);
    rateLimitDelay("xtruyen.vn");
    var doc = fetchDoc(url);
    if (!doc) return Response.error(formatChallengeError("XTruyện", url));

    var title = safeFirst(doc.select("h1.xt-story-title")) || safeFirst(doc.select("h1"));
    var cover = safeFirst(doc.select(".xt-cover-box img, .summary_image img, .tab-summary img, .post-thumb img"));
    var intro = safeFirst(doc.select("#xtSynopsisBody, .xt-synopsis-body, .summary__content, .manga-excerpt, .description-summary"));
    if (intro) intro.select(".c-content-readmore, .xt-readmore-btn").remove();

    var coverUrl = "";
    if (cover) {
        coverUrl = cover.attr("data-src") || cover.attr("src") || "";
        if (coverUrl.indexOf("data:") === 0) coverUrl = cover.attr("src") || "";
        if (coverUrl.indexOf("data:") === 0) coverUrl = "";
        if (coverUrl && !/^https?:\/\//i.test(coverUrl)) {
            coverUrl = coverUrl.charAt(0) === "/" ? siteOrigin() + coverUrl : BASE_URL + "/" + coverUrl;
        }
    }

    var authorText = "";
    var statusText = "";
    var genres = [];
    var seen = {};
    function addGenreLink(e) {
        var name = cleanText(e.text());
        var href = e.attr("href");
        if (!name || !href || seen[href]) return;
        seen[href] = true;
        genres.push({ title: name, input: absUrl(href), script: "book.js" });
    }

    doc.select(".xt-meta-list .xt-meta-row").forEach(function (row) {
        var lblEl = safeFirst(row.select(".xt-meta-label"));
        var valEl = safeFirst(row.select(".xt-meta-val"));
        if (!lblEl || !valEl) return;
        var label = cleanText(lblEl.text()).toLowerCase();
        if (label.indexOf("tác giả") !== -1) {
            var aEl = safeFirst(valEl.select("a"));
            authorText = cleanText(aEl ? aEl.text() : valEl.text());
        } else if (label.indexOf("thể loại") !== -1) {
            valEl.select("a").forEach(addGenreLink);
        } else if (label.indexOf("trạng thái") !== -1) {
            statusText = cleanText(valEl.text());
        }
    });

    if (!authorText) {
        var legAuthor = safeFirst(doc.select(".author-content a"));
        if (legAuthor) authorText = cleanText(legAuthor.text());
    }
    if (!statusText) {
        var legStatus = safeFirst(doc.select(".post-status .summary-content"));
        if (legStatus) statusText = cleanText(legStatus.text());
    }
    if (genres.length === 0) {
        doc.select(".genres-content a").forEach(addGenreLink);
    }

    var infoHtml = "";
    if (statusText) infoHtml += "<p>Trạng thái: " + statusText + "</p>";
    if (authorText) infoHtml += "<p>Tác giả: " + authorText + "</p>";

    var low = statusText.toLowerCase();
    return Response.success({
        name: title ? cleanText(title.text()) : "",
        author: authorText,
        cover: coverUrl,
        description: intro ? intro.html() : "",
        detail: infoHtml,
        url: url,
        type: "novel",
        format: "novel",
        ongoing: low.indexOf("hoàn") < 0 && low.indexOf("full") < 0 && low.indexOf("end") < 0,
        genres: genres
    });
}
