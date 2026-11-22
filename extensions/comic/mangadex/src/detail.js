// detail.js — thong tin chi tiet mot truyen MangaDex qua API JSON.
// URL vao: https://mangadex.org/title/<uuid> (link tu search/explore).
// API: GET /manga/<id>?includes[]=cover_art&includes[]=author&includes[]=artist
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

function execute(url) {
    url = normalizeUrl(url);
    var id = mdxIdFromUrl(url, "title");
    if (!id) return Response.error("Không đọc được mã truyện từ URL: " + url);

    var data = mdxGet("/manga/" + id + "?includes[]=cover_art&includes[]=author&includes[]=artist");
    if (!data || !data.data) return Response.error("Không tải được thông tin truyện từ MangaDex: " + url);

    var manga = data.data;
    var attrs = manga.attributes || {};
    var rels = manga.relationships || [];

    // The loai/chu de/dinh dang -> chip genres, bam vao mo danh sach loc
    // theo tag do (search.js nhan input la duong dan API).
    var genres = [];
    var tags = attrs.tags || [];
    for (var i = 0; i < tags.length; i++) {
        var tagName = "";
        try {
            var names = tags[i].attributes.name || {};
            tagName = names.vi || names.en || "";
        } catch (e) {
            tagName = "";
        }
        if (!tagName || !tags[i].id) continue;
        genres.push({
            title: tagName,
            input: "/manga?includedTags[]=" + tags[i].id + "&availableTranslatedLanguage[]=vi&hasAvailableChapters=true&contentRating[]=safe&contentRating[]=suggestive&order[followedCount]=desc",
            script: "search.js"
        });
    }

    var statusText = mdxStatusText(attrs.status);
    var detailLines = [];
    if (statusText) detailLines.push("Trạng thái: " + statusText);
    if (attrs.year) detailLines.push("Năm: " + attrs.year);
    if (attrs.contentRating) detailLines.push("Mức nội dung: " + attrs.contentRating);
    if (attrs.originalLanguage) detailLines.push("Ngôn ngữ gốc: " + attrs.originalLanguage);

    return Response.success({
        name: mdxTitle(attrs),
        author: mdxAuthors(rels),
        cover: mdxCover(manga.id, rels, "512"),
        description: mdxDescription(attrs),
        detail: detailLines.join("\n"),
        url: BASE_URL + "/title/" + manga.id,
        type: "comic",
        format: "comic",
        ongoing: attrs.status === "ongoing",
        genres: genres
    });
}
