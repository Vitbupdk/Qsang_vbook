load('config.js');
function execute(data) {
    try {
        var song = songInfo(data);
        var url = resolveAudio(song.id);
        return Response.success({type: "native", data: url, host: BASE_URL, headers: {"User-Agent": UA}, lyrics: lyricData(song.id)});
    } catch (e) { return Response.error(String(e.message || e)); }
}
