load('config.js');
load('browse.js');
function execute(url) {
    try {
        if (isPlaylist(url)) return Response.success(playlistToc(url)); var song = songInfo(url); return Response.success([{name: song.name || "Phát bài hát", url: song.url, host: BASE_URL}]); }
    catch (e) { return Response.error(String(e.message || e)); }
}
