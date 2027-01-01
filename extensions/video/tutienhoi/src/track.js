load("config.js");
load("video-media-helpers.js");

function execute(data) {
    try {
        var raw = String(data || "").trim();
        if (!raw) return Response.error("Thiếu dữ liệu nguồn phát.");

        var watchUrl = normalizeUrl(raw).replace("/chi-tiet-phim/", "/xem-phim/");
        // tutienhoi.com hides HLS segments inside JPEG/PNG files decoded by a custom
        // hls.js pLoader/fLoader + Web Worker. Passing JSON with `embed` tells vBook
        // to skip headless media sniffing and embed the page's own player directly.
        return Response.success({
            type: "webview",
            data: JSON.stringify({
                data: watchUrl,
                embed: watchUrl,
                host: BASE_URL
            }),
            host: BASE_URL,
            headers: {
                "User-Agent": "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
                "Referer": BASE_URL + "/"
            },
            timeSkip: []
        });
    } catch (e) {
        if (isOutOfMemoryError(e)) {
            return Response.error("VBook thiếu bộ nhớ. Hãy đóng trình phát và mở lại tập này.");
        }
        return Response.error(String(e && e.message ? e.message : e));
    }
}
