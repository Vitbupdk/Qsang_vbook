load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    var response = fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    var title = doc.select(".view_tit h1, h1").first();
    var artist = doc.select(".user_name a, .show_userCard_link").first();
    var cover = doc.select(".user_tx img").first();
    var info = doc.select(".view_info").first();
    var lyric = doc.select(".lrc-tab-content").first();
    var handle = songHandle(url);
    if (!handle) return Response.error("URL bài hát không hợp lệ");
    return Response.success({
        name: title ? title.text().trim() : doc.title().split(" - ")[0],
        author: artist ? artist.text().trim() : "",
        cover: cover ? absoluteUrl(cover.attr("src")) : "",
        description: lyric ? lyric.html() : "",
        detail: info ? info.html() : "",
        url: url,
        type: "audio",
        format: "audio",
        ongoing: false,
        nsfw: false,
        locale: "zh-CN",
        genres: [{ title: typeName(handle.split("$")[0]), input: "/" + handle.split("$")[0] + "/list?t=1&l=&s=", script: "search.js" }],
        tags: [],
        suggests: [],
        reviews: [],
        comments: []
    });
}
