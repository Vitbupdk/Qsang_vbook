load('config.js');

function execute(url) {
    url = normalizeUrl(url);
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    var name = doc.select(".ct-info h1").text().trim();
    var chapters = chapterJson(response.text());
    var tracks = [];

    for (var i = 0; i < chapters.length; i++) {
        var chapter = chapters[i] || {};
        var path = String(chapter.audio_path || "");
        if (!path) continue;
        tracks.push({
            name: String(chapter.title || ("Phần " + (i + 1))),
            url: absoluteUrl("/uploads/audio/" + path),
            description: name,
            lock: false,
            pay: false
        });
    }

    if (tracks.length === 0) {
        var audio = pageAudioInfo(response.text());
        tracks.push({ name: name || "Podcast", url: audio || url, description: "MACHU TEAM", lock: false, pay: false });
    }
    return Response.success(tracks);
}
