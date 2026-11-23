// detail.js — Chi tiet truyen: /<the-loai>/<id>/.
// Ten: h1. Bia: meta og:image (/d/file/...jpg). Tac gia: link
// /writer/<id>/. Mo ta: meta description (day du hon doan gioi thieu
// tren trang). The loai: slug dau tien cua URL. Trang khong co marker
// trang thai ro rang — ongoing=false chi khi thay 完结/已完结/全本.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).split("#")[0].split("?")[0];
    var r = fetchTyDoc(url);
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
    var authorEl = safeFirst(doc.select("a[href^='/writer/']"));
    if (authorEl) {
        var at = cleanText(authorEl.text());
        if (at) author = at;
    }

    var description = "";
    var dm = raw.match(/name="description" content="([^"]+)"/);
    if (dm) description = cleanText(dm[1]);
    if (description.length > 500) description = description.substring(0, 500);

    var ongoing = true;
    if (raw.indexOf("已完结") !== -1 || raw.indexOf("已完結") !== -1 ||
        raw.indexOf("全本") !== -1) {
        ongoing = false;
    }
    var statusText = ongoing ? "Đang cập nhật" : "Hoàn thành";

    var genres = [];
    var suggests = [];
    var slugMatch = url.match(/tyshu\.cc\/([a-z]+)\/\d+/);
    if (slugMatch) {
        var catTitle = categoryTitle(slugMatch[1]);
        if (catTitle) {
            var catInput = BASE_URL + "/" + slugMatch[1] + "/";
            genres.push({ title: catTitle, input: catInput, script: "gen.js" });
            suggests.push({ title: "Truyện cùng thể loại", input: catInput, script: "gen.js" });
        }
    }

    var detailParts = [];
    detailParts.push("<p><strong>Tác giả:</strong> " + author + "</p>");
    detailParts.push("<p><strong>Trạng thái:</strong> " + statusText + "</p>");
    if (genres.length > 0) {
        detailParts.push("<p><strong>Thể loại:</strong> " + genres[0].title + "</p>");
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
