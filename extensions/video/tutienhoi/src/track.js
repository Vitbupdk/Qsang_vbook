load("config.js");
load("video-media-helpers.js");

function execute(data) {
    try {
        var raw = String(data || "").trim();
        if (!raw) return Response.error("Thiếu dữ liệu nguồn phát.");

        if (raw.charAt(0) === "{") {
            var info = JSON.parse(raw);
            if (info && info.url) {
                var track = buildNativeVideoTrack(info.url, {
                    host: BASE_URL,
                    mimeType: info.mimeType || "",
                    headers: { "Referer": info.referer || (BASE_URL + "/") },
                    subtitles: Array.isArray(info.subtitles) ? info.subtitles : []
                });
                if (track) return Response.success(track);
            }
        }

        if (raw.indexOf(".m3u8") !== -1 || raw.indexOf(".mp4") !== -1) {
            return Response.success(buildNativeVideoTrack(raw, {
                host: BASE_URL,
                headers: { "Referer": BASE_URL + "/" }
            }));
        }

        return Response.success({
            type: "auto",
            data: raw,
            host: BASE_URL,
            headers: { "Referer": BASE_URL + "/" },
            timeSkip: []
        });
    } catch (e) {
        if (isOutOfMemoryError(e)) {
            return Response.error("VBook thiếu bộ nhớ. Hãy đóng trình phát và mở lại tập này.");
        }
        return Response.error(String(e && e.message ? e.message : e));
    }
}
