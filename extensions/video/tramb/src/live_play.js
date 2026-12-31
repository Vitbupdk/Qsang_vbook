function liveStreams(id, quality) {
    var data = requestJson("/xlive/web-room/v2/index/getRoomPlayInfo?room_id=" + id
        + "&protocol=0,1&format=0,1,2&codec=0,1&qn=" + quality + "&platform=web&ptype=8");
    if (data.is_locked || data.is_hidden || (data.encrypted && !data.pwd_verified)) {
        throw new Error("Phòng livestream bị hạn chế truy cập.");
    }
    if (Number(data.live_status) !== 1) throw new Error("Phòng hiện không phát trực tiếp.");
    var play = data.playurl_info && data.playurl_info.playurl;
    if (!play || !play.stream) throw new Error("Bilibili không cấp luồng phát cho phòng này.");
    var streams = [];
    play.stream.forEach(function (stream) {
        (stream.format || []).forEach(function (format) {
            var hls = stream.protocol_name === "http_hls";
            if (!hls && format.format_name !== "flv") return;
            (format.codec || []).forEach(function (codec) {
                if (!codec.base_url || !codec.url_info || !codec.url_info.length) return;
                // Some radio rooms stall on TS playlists while the AVC FLV feed works.
                var priority = hls ? (format.format_name === "fmp4" ? 12 : 7) : (codec.codec_name === "avc" ? 8 : 6);
                if (codec.codec_name === "avc") priority += 3;
                streams.push({ codec: codec, priority: priority, hls: hls });
            });
        });
    });
    if (!streams.length) throw new Error("Không tìm thấy luồng livestream tương thích.");
    streams.sort(function (a, b) { return b.priority - a.priority; });
    return { streams: streams, qualities: play.g_qn_desc || [] };
}

function liveTracks(id) {
    var play = liveStreams(id, 10000);
    var labels = {}, levels = [];
    play.qualities.forEach(function (item) { labels[item.qn] = item.desc; });
    play.streams.forEach(function (stream) {
        var codec = stream.codec;
        (codec.accept_qn || []).concat([codec.current_qn]).forEach(function (qn) {
            qn = Number(qn);
            if (qn > 0 && levels.indexOf(qn) < 0) levels.push(qn);
        });
    });
    // Start with the original stream. Higher HDR tiers may require a different decoder.
    levels.sort(function (a, b) { return a === 10000 ? -1 : b === 10000 ? 1 : b - a; });
    var vietnamese = {
        "原画": "Bản gốc", "原画真彩": "Bản gốc màu chân thực",
        "蓝光": "Chất lượng Blu-ray", "超清": "Siêu nét", "高清": "Độ nét cao",
        "标清": "Độ nét tiêu chuẩn", "流畅": "Ưu tiên mượt", "杜比": "Chất lượng Dolby"
    };
    return levels.map(function (qn) {
        var label = labels[qn];
        var title = vietnamese[label] ? vietnamese[label] + " (" + label + ")" : "Chất lượng " + (label || qn);
        return { title: title, data: JSON.stringify({ room: id, qn: qn }) };
    });
}

function liveTrack(id, quality) {
    if (!/^[1-9]\d*$/.test(String(id)) || !/^[1-9]\d*$/.test(String(quality))) throw new Error("Nguồn livestream không hợp lệ.");
    var streams = liveStreams(id, quality).streams;
    var headers = { "Referer": LIVE_URL + "/" + id, "User-Agent": BILI_UA };
    var deadline = Date.now() + 8000;
    for (var i = 0; i < streams.length; i++) {
        var stream = streams[i], codec = stream.codec;
        if (Number(codec.current_qn) !== Number(quality)) continue;
        for (var j = 0; j < codec.url_info.length; j++) {
            var info = codec.url_info[j];
            if (!/^https?:\/\/[^/]+\/?$/i.test(info.host)) continue;
            var url = info.host + codec.base_url;
            var extra = String(info.extra || "").replace(/^[?&]+/, "");
            if (extra) url += (/[?&]$/.test(url) ? "" : url.indexOf("?") < 0 ? "?" : "&") + extra;
            var remaining = deadline - Date.now();
            if (remaining <= 0) break;
            try {
                // An FLV stream has no end, so request only its headers.
                var response = fetch(url, { method: stream.hls ? "GET" : "HEAD", headers: headers, timeout: Math.min(3000, remaining) });
                if (!response.ok) continue;
                if (!stream.hls) {
                    if (!/flv|octet-stream/i.test(String(response.header("Content-Type")))) continue;
                    return { type: "native", data: url, headers: headers, mimeType: "video/x-flv" };
                }
                if (!/^\s*#EXTM3U/.test(String(response.text()))) continue;
                return { type: "native", data: url, headers: headers, mimeType: "application/x-mpegURL" };
            } catch (ignored) {}
        }
    }
    throw new Error("Không mở được luồng livestream. Hãy chọn chất lượng khác hoặc mở lại phòng.");
}
