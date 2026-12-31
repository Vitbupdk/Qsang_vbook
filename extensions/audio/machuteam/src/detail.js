load('config.js');

function execute(url) {
    url = normalizeUrl(url);
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    var name = doc.select(".ct-info h1").text().trim();
    if (!name) name = doc.select('meta[property="og:title"]').attr("content");
    if (!name) return Response.error("Không tìm thấy podcast");

    var description = doc.select(".ct-info > p").html();
    var meta = doc.select(".ct-info .ct-meta").text().trim();
    var cover = absoluteUrl(doc.select('meta[property="og:image"]').attr("content"));
    var chapters = chapterJson(response.text());

    return Response.success({
        name: name,
        author: "MACHU TEAM",
        cover: cover,
        description: description,
        detail: meta,
        url: url,
        type: "audio",
        format: chapters.length > 0 ? "album" : "audio",
        ongoing: false,
        nsfw: false,
        locale: "vi_VN",
        tags: [],
        genres: [],
        suggests: [],
        reviews: [],
        comments: []
    });
}
