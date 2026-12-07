// track.js — buoc 2 (chap -> track): tra luong native .m3u8/.mp4 cho ExoPlayer.
// host lay tu origin cua CDN video that; Referer dung BASE_URL + "/".
// Nap file config.js. Thuan Rhino ES6.
load('config.js');

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : BASE_URL;
}

function execute(data) {
    var stream = String(data || "").replace(/^\s+|\s+$/g, "");
    if (!stream) return Response.error("Không có dữ liệu link phát.");
    var host = originOf(stream);

    if (/\.m3u8(\?|#|&|$)/i.test(stream)) {
        return Response.success({
            type: "native",
            data: stream,
            host: host,
            mimeType: "application/x-mpegURL",
            headers: { "Referer": BASE_URL + "/" },
            timeSkip: []
        });
    }
    if (/\.mp4(\?|#|&|$)/i.test(stream)) {
        return Response.success({
            type: "native",
            data: stream,
            host: host,
            mimeType: "video/mp4",
            headers: { "Referer": BASE_URL + "/" },
            timeSkip: []
        });
    }

    return Response.error("Không giải được luồng video trực tiếp (.m3u8/.mp4) từ máy chủ này.");
}
