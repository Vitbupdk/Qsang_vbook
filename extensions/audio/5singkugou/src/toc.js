load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    var response = fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    var title = doc.select(".view_tit h1, .song_title").first();
    var handle = songHandle(url);
    if (!handle) return Response.error("URL bài hát không hợp lệ");
    return Response.success([{
        name: title ? title.text().trim() : doc.title().split(" - ")[0],
        url: url,
        description: typeName(handle.split("$")[0]),
        lock: false,
        pay: false
    }]);
}
