load('config.js');
function execute(url) {
    try { var song = songInfo(url); return Response.success([{title: "Phát nhạc", data: song.url}]); }
    catch (e) { return Response.error(String(e.message || e)); }
}
