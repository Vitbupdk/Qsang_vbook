// detail.js — thong tin chi tiet mot truyen cua Truyen Full (truyenfull.live).
// Cau truc trang chi tiet (kiem chung 2026-12-28):
//   ten: h3.title (fallback h1)
//   anh bia: .book img (src / data-src)
//   tac gia: .info a[href*="/tac-gia/"]
//   the loai: .info a[href*="/the-loai/"] -> book.js
//   trang thai: .info nhan "Trạng thái:" ("Full" = hoan thanh, "Đang ra" = dang cap nhat)
//   mo ta: .desc-text (fallback .story-summary)
//   danh gia: .rate .rate-holder[data-score]
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

var RESERVED_SLUGS = {
    "the-loai": true,
    "danh-sach": true,
    "tac-gia": true,
    "tim-kiem": true,
    "lien-he": true,
    "tos": true,
    "gioi-thieu": true,
    "chinh-sach": true,
    "dmca": true,
    "bang-xep-hang": true,
    "sitemap": true
};

function labelValue(text, label, nextLabels) {
    var t = String(text || "");
    var idx = t.indexOf(label);
    if (idx === -1) return "";
    var rest = t.substring(idx + label.length).replace(/^[\s:：\-–—]+/, "");
    var cut = rest.length;
    var i = 0;
    for (i = 0; i < nextLabels.length; i++) {
        var j = rest.indexOf(nextLabels[i]);
        if (j !== -1 && j < cut) cut = j;
    }
    return cleanText(rest.substring(0, cut));
}

function execute(url) {
    url = normalizeUrl(url).split("#")[0].split("?")[0];
    url = url.replace(/\/trang-\d+\/?$/, "/");
    if (url.charAt(url.length - 1) !== "/") url += "/";

    var doc = fetchLiveDoc(url);
    if (!doc) return Response.error("Không tải được trang truyện: " + url);

    var nameEl = selectFirst(doc, "h3.title");
    if (!nameEl) nameEl = selectFirst(doc, "h1");
    var name = nameEl ? cleanText(nameEl.text()) : "";
    if (!name) return Response.error("Không đọc được tên truyện: " + url);

    var cover = "";
    var img = selectFirst(doc, ".book img");
    if (!img) img = selectFirst(doc, "img[itemprop=\"image\"]");
    if (img) cover = absCoverUrl(img.attr("src") || img.attr("data-src") || "");

    var infoEl = selectFirst(doc, ".info");
    var infoText = infoEl ? cleanText(infoEl.text()) : "";

    var author = "";
    var authorUrl = "";
    var authorEl = selectFirst(doc, ".info a[href*=\"/tac-gia/\"]");
    if (authorEl) {
        author = cleanText(authorEl.text());
        var aHref = authorEl.attr("href");
        if (aHref) authorUrl = absUrl(aHref);
    }
    if (!author) author = labelValue(infoText, "Tác giả", ["Thể loại", "Trạng thái", "Nguồn", "Ngày đăng"]);

    var statusText = labelValue(infoText, "Trạng thái", ["Nguồn", "Ngày đăng", "Thể loại"]);
    var lowerStatus = statusText.toLowerCase();
    var ongoing = lowerStatus.indexOf("full") === -1 && lowerStatus.indexOf("hoàn") === -1;

    var rateScore = "";
    var rateHolder = selectFirst(doc, ".rate .rate-holder");
    if (rateHolder) {
        var score = cleanText(rateHolder.attr("data-score"));
        if (score && score !== "0") {
            rateScore = score + "/10";
        }
    }

    var genres = [];
    var seenGenre = {};
    var genreEls = doc.select(".info a[href*=\"/the-loai/\"]");
    var gi = 0;
    for (gi = 0; gi < genreEls.size(); gi++) {
        var gEl = genreEls.get(gi);
        var href = gEl.attr("href");
        var title = cleanText(gEl.text());
        if (!href || !title) continue;
        var link = absUrl(href);
        if (seenGenre[link]) continue;
        seenGenre[link] = true;
        genres.push({ title: title, input: link, script: "book.js" });
    }

    var description = "";
    var descEl = selectFirst(doc, ".desc-text");
    if (descEl) {
        description = String(descEl.html());
    }
    if (!description) {
        var sumEl = selectFirst(doc, ".story-summary");
        if (sumEl) description = String(sumEl.html());
    }

    var detailHtml = "";
    if (author) detailHtml += "Tác giả: " + author + "<br>";
    detailHtml += "Trạng thái: " + (ongoing ? "Đang ra" : "Full") + "<br>";
    if (rateScore) detailHtml += "Đánh giá: " + rateScore + "<br>";
    if (genres.length > 0) {
        var gnames = [];
        for (gi = 0; gi < genres.length; gi++) gnames.push(genres[gi].title);
        detailHtml += "Thể loại: " + gnames.join(", ");
    }

    var suggests = [];
    if (authorUrl) {
        suggests.push({ title: "Truyện cùng tác giả", input: authorUrl, script: "book.js" });
    }
    var seenSug = {};
    var allLinks = doc.select(".list-truyen a[href]");
    var si = 0;
    for (si = 0; si < allLinks.size(); si++) {
        var aEl = allLinks.get(si);
        var sHref = aEl.attr("href");
        if (!sHref) continue;
        var sLink = absUrl(sHref).split("#")[0].split("?")[0];
        if (sLink.charAt(sLink.length - 1) !== "/") sLink += "/";
        var m = sLink.match(/^https?:\/\/[^\/]+\/([a-z0-9-]+)\/$/);
        if (!m || RESERVED_SLUGS[m[1]]) continue;
        if (sLink === url || seenSug[sLink]) continue;
        var sTitle = cleanText(aEl.text()) || cleanText(aEl.attr("title"));
        if (!sTitle) continue;
        seenSug[sLink] = true;
        suggests.push({ title: sTitle, input: sLink, script: "detail.js" });
        if (suggests.length >= 10) break;
    }

    return Response.success({
        name: name,
        author: author,
        cover: cover,
        description: description,
        detail: detailHtml,
        url: url,
        host: siteOrigin(),
        type: "novel",
        format: "novel",
        ongoing: ongoing,
        genres: genres,
        suggests: suggests
    });
}
