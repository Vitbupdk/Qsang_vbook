load("config.js");

function execute(url) {
    var watchUrl = normalizeUrl(url).replace("/chi-tiet-phim/", "/xem-phim/");
    var res = fetch(watchUrl, { timeout: 25000, headers: TTH_HEADERS });
    if (!res || !res.ok) {
        return Response.error("Không tải được trang xem phim (HTTP " + (res ? res.status : 0) + ").");
    }
    var pb = extractPlaybackFromHtml(res.text());
    var servers = [];
    if (pb.hls) {
        servers.push({
            title: "Tu Tiên Hội (HLS)",
            data: JSON.stringify({
                url: pb.hls,
                mimeType: "application/x-mpegURL",
                referer: watchUrl,
                subtitles: pb.subtitles
            })
        });
    }
    if (pb.mp4) {
        servers.push({
            title: "Tu Tiên Hội (MP4)",
            data: JSON.stringify({
                url: pb.mp4,
                mimeType: "video/mp4",
                referer: watchUrl,
                subtitles: pb.subtitles
            })
        });
    }
    if (servers.length === 0) {
        servers.push({ title: "Auto", data: watchUrl });
    }
    return Response.success(servers);
}
