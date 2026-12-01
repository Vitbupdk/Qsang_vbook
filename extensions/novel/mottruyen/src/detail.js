// detail.js — chi tiet truyen tu API /api/v1/story/{id}.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var storyId = mtExtractStoryId(url);
    if (!storyId) {
        return Response.error("Không xác định được mã truyện từ URL: " + url);
    }

    var res = mtFetchJson(API_BASE + "/api/v1/story/" + storyId);
    if (!res.ok) return Response.error(res.error);

    var d = res.data;
    if (!d || !d.id || !d.name) {
        return Response.error("Không tìm thấy thông tin truyện: " + url);
    }

    var authorName = mtAuthorName(d);
    var genres = [];
    var seen = {};
    if (d.category instanceof Array) {
        var i = 0;
        for (i = 0; i < d.category.length; i++) {
            var cat = d.category[i];
            if (!cat || !cat.id || !cat.name) continue;
            var cid = String(cat.id);
            if (seen[cid]) continue;
            seen[cid] = true;
            genres.push({
                title: cleanText(cat.name),
                input: "category:" + cid,
                script: "book.js"
            });
        }
    }

    var detailLines = [];
    if (authorName) detailLines.push("Tác giả: " + authorName);
    detailLines.push("Trạng thái: " + (d.finish === true ? "Hoàn thành" : "Đang ra"));
    if (typeof d.countChapter === "number") detailLines.push("Số chương: " + d.countChapter);
    if (typeof d.countWord === "number" && d.countWord > 0) detailLines.push("Số chữ: " + d.countWord);
    if (typeof d.view === "number") detailLines.push("Lượt xem: " + d.view);
    if (d.packageType) detailLines.push("Gói đọc: " + String(d.packageType));

    var desc = d.introduce ? cleanHtml(d.introduce) : "";
    var canonicalUrl = mtStoryUrl(d);

    return Response.success({
        name: cleanText(d.name),
        author: authorName,
        cover: mtCoverUrl(d.image),
        description: desc,
        detail: detailLines.join("<br>"),
        url: canonicalUrl,
        type: "novel",
        format: "novel",
        ongoing: d.finish !== true,
        nsfw: false,
        locale: "vi_VN",
        genres: genres
    });
}
