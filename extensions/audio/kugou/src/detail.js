load('config.js');
load('browse.js');
function execute(url) {
    try {
        if (isPlaylist(url)) return Response.success(playlistDetail(url));
        var song = songInfo(url);
        if (!song.name) return Response.error("Hãy mở bài hát từ kết quả tìm kiếm của extension.");
        return Response.success({name: song.name, author: song.author, cover: song.cover, url: song.url, host: BASE_URL, type: "audio", format: "audio", locale: "zh-CN", ongoing: false, description: "Ca sĩ: " + escapeHtml(song.author) + "<br>Album: " + escapeHtml(song.album) + "<br>Thời lượng: " + escapeHtml(song.duration) + " giây", detail: "Bài hát", genres: [], tags: [], suggests: [], comments: [], reviews: []});
    } catch (e) { return Response.error(String(e.message || e)); }
}
