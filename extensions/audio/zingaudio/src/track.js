// track.js — audio pipeline buoc 2: giai #part=N thanh link MP3 native qua WP admin-ajax.
// Ton trong VIP/paywall: neu tap bi khoa thi bao ro thong bao tieng Viet.
load("config.js");
load("rate-limit.js");
load("video-media-helpers.js");

function execute(data) {
    try {
        return _resolveTrack(data);
    } catch (e) {
        if (isOutOfMemoryError(e)) {
            return Response.error("VBook thiếu bộ nhớ. Hãy đóng trình phát và mở lại tập này.");
        }
        return Response.error(String(e && e.message ? e.message : e));
    }
}

function _resolveTrack(data) {
    var raw = String(data || "").replace(/^\s+|\s+$/g, "");
    if (!raw) return Response.error("Thiếu dữ liệu track audio.");

    if (/\.(mp3|m4a|aac|ogg)(?:[?#]|$)/i.test(raw) && raw.indexOf("#part=") === -1) {
        return Response.success({
            type: "native",
            data: raw,
            host: BASE_URL,
            mimeType: "audio/mpeg",
            headers: { "Referer": BASE_URL + "/" },
            audios: [],
            lyrics: []
        });
    }

    var partNum = extractPartNumber(raw);
    if (partNum <= 0) partNum = 1;
    var baseStory = stripFragment(normalizeUrl(raw));
    var freshUrl = zingFreshListenUrl(baseStory);

    var pageOut = pacedFetch(freshUrl, { timeout: 25000 });
    if (!pageOut.ok || !pageOut.res) {
        if (pageOut.status === 405 || pageOut.status === 429) {
            return Response.error(rateLimitErrorMessage(pageOut.status, freshUrl));
        }
        return Response.error("Không lấy được phiên nghe audio (HTTP " + pageOut.status + ").");
    }

    var html = pageOut.res.text();
    var cfg = parseZingAudioConfig(html);
    if (isPartLocked(cfg, partNum)) {
        return Response.error("Tập " + partNum + " yêu cầu tài khoản VIP trên Zing Audio (extension không vượt paywall).");
    }

    if (!cfg.postId || !cfg.nonce) {
        var inlineMp3 = extractInlineMp3List(html);
        if (inlineMp3.length >= partNum) {
            return Response.success({
                type: "native",
                data: inlineMp3[partNum - 1],
                host: BASE_URL,
                mimeType: "audio/mpeg",
                headers: { "Referer": baseStory },
                audios: [],
                lyrics: []
            });
        }
        return Response.error("Không lấy được nonce/postId hợp lệ từ Zing Audio.");
    }

    var ajaxOut = pacedFetch(cfg.url, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "Referer": freshUrl
        },
        body: "action=zingaudio_audio_url&post_id=" + encodeURIComponent(cfg.postId) +
            "&part=" + encodeURIComponent(String(partNum)) +
            "&nonce=" + encodeURIComponent(cfg.nonce),
        timeout: 25000
    });
    if (!ajaxOut.ok || !ajaxOut.res) {
        return Response.error("Không lấy được URL audio từ máy chủ (HTTP " + ajaxOut.status + ").");
    }

    var payload;
    try {
        payload = JSON.parse(ajaxOut.res.text());
    } catch (eJson) {
        return Response.error("Phản hồi audio từ Zing Audio không đúng định dạng JSON.");
    }
    var audioUrl = "";
    if (payload && payload.success && payload.data) {
        audioUrl = typeof payload.data === "string" ? payload.data : (payload.data.url || payload.data.mp3 || "");
    } else if (payload && payload.url) {
        audioUrl = payload.url;
    }
    if (!audioUrl) {
        return Response.error("Zing Audio không trả về đường dẫn phát cho tập " + partNum + ".");
    }
    if (audioUrl.indexOf("//") === 0) audioUrl = "https:" + audioUrl;

    return Response.success({
        type: "native",
        data: audioUrl,
        host: BASE_URL,
        mimeType: "audio/mpeg",
        headers: { "Referer": baseStory },
        audios: [],
        lyrics: []
    });
}
