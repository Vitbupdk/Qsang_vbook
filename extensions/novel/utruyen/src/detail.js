// detail.js — Chi tiet truyen: /truyen/<slug>.
// Ten: h1. Bia: meta og:image (/covers/<slug>.webp). Tac gia / Trang
// thai: nhan "Tac gia:" / "Trang thai:" + span ke tiep (doc bang regex
// tren rawHtml vi selector theo nhan text khong on dinh). The loai:
// chip a.rounded-full[href^="/the-loai/"] (loc theo class de khong dinh
// menu the loai o header). Mo ta: div.prose, fallback meta description.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).split("#")[0].split("?")[0];
    var r = fetchUPage(url);
    if (r.error) return Response.error(r.error);
    var doc = r.doc;
    var raw = String(r.rawHtml || "");

    var name = "";
    var nameEl = safeFirst(doc.select("h1"));
    if (nameEl) name = cleanText(nameEl.text());
    if (!name) return Response.error("Không tìm thấy thông tin truyện.");

    var cover = "";
    var coverEl = safeFirst(doc.select("meta[property='og:image']"));
    if (coverEl) cover = String(coverEl.attr("content") || "").trim();
    if (!cover) {
        var cm = raw.match(/property="og:image" content="([^"]+)"/);
        if (cm) cover = cm[1];
    }
    if (cover) cover = normalizeUrl(cover);

    var author = "Đang cập nhật";
    var am = raw.match(/Tác giả:\s*<\/span>\s*<span[^>]*>([^<]+)<\/span>/);
    if (am && cleanText(am[1])) author = cleanText(am[1]);

    var statusText = "Đang cập nhật";
    var sm = raw.match(/Trạng thái:\s*<\/span>\s*<span[^>]*>([^<]+)<\/span>/);
    if (sm && cleanText(sm[1])) statusText = cleanText(sm[1]);

    var lowerStatus = statusText.toLowerCase();
    var ongoing = lowerStatus.indexOf("hoàn thành") === -1 &&
                  lowerStatus.indexOf("đã hoàn") === -1 &&
                  lowerStatus.indexOf("full") === -1 &&
                  lowerStatus.indexOf("complete") === -1;

    var genres = [];
    var genreTexts = [];
    var seenGenre = {};
    var chips = doc.select("a[href^='/the-loai/']");
    for (var i = 0; i < chips.size(); i++) {
        var chip = chips.get(i);
        var cls = String(chip.attr("class") || "");
        if (cls.indexOf("rounded-full") === -1) continue;
        var catName = cleanText(chip.text());
        var catHref = String(chip.attr("href") || "").trim();
        if (!catName || !catHref) continue;
        var full = normalizeUrl(catHref);
        if (seenGenre[full]) continue;
        seenGenre[full] = true;
        genres.push({ title: catName, input: full, script: "gen.js" });
        genreTexts.push(catName);
    }

    var description = "";
    var descEl = safeFirst(doc.select("div.prose"));
    if (descEl) description = cleanText(descEl.text());
    if (!description) {
        var dm = raw.match(/name="description" content="([^"]+)"/);
        if (dm) description = cleanText(dm[1]);
    }
    if (description.length > 500) description = description.substring(0, 500);

    var suggests = [];
    if (genres.length > 0) {
        suggests.push({ title: "Truyện cùng thể loại", input: genres[0].input, script: "gen.js" });
    }

    var detailParts = [];
    detailParts.push("<p><strong>Tác giả:</strong> " + author + "</p>");
    detailParts.push("<p><strong>Trạng thái:</strong> " + statusText + "</p>");
    if (genreTexts.length > 0) {
        detailParts.push("<p><strong>Thể loại:</strong> " + genreTexts.join(", ") + "</p>");
    }
    var detail = detailParts.join("");

    return Response.success({
        name: name,
        cover: cover,
        author: author,
        description: description,
        detail: detail,
        url: url,
        type: "novel",
        format: "novel",
        ongoing: ongoing,
        genres: genres,
        suggests: suggests,
        host: BASE_URL
    });
}
