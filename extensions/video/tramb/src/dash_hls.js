function dashRange(value) {
    var match = /^(\d+)-(\d+)$/.exec(String(value || ""));
    if (!match || Number(match[2]) < Number(match[1]) || Number(match[2]) > 9007199254740991) {
        throw new Error("Bilibili không cấp khoảng byte DASH hợp lệ.");
    }
    return { start: Number(match[1]), end: Number(match[2]), text: match[1] + "-" + match[2] };
}

function dashSegments(hex, indexStart, fileSize) {
    function read(offset, length) {
        return parseInt(hex.substring(offset * 2, (offset + length) * 2), 16);
    }
    var bytes = hex.length / 2;
    var start = 0, size, end;
    while (start + 8 <= bytes) {
        size = read(start, 4);
        end = start + size;
        if (size < 8 || end > bytes) break;
        if (read(start + 4, 4) === 0x73696478) break; // sidx
        start = end;
    }
    if (start + 32 > bytes || end > bytes || read(start + 4, 4) !== 0x73696478) {
        throw new Error("Không đọc được chỉ mục sidx của luồng DASH.");
    }
    var version = read(start + 8, 1);
    var timescale = read(start + 16, 4);
    var countAt = start + (version === 0 ? 30 : 38);
    var count = read(countAt, 2);
    if ((version !== 0 && version !== 1) || !timescale || !count || countAt + 2 + 12 * count > end) {
        throw new Error("Chỉ mục sidx của luồng DASH không hợp lệ.");
    }
    var firstOffset = version === 0 ? read(start + 24, 4) : read(start + 28, 4) * 4294967296 + read(start + 32, 4);
    var offset = indexStart + end + firstOffset, segments = [];
    for (var i = 0; i < count; i++) {
        var entry = countAt + 2 + i * 12;
        var length = read(entry, 4);
        var duration = read(entry + 4, 4) / timescale;
        if (length < 1 || length >= 2147483648 || !duration || offset + length > fileSize) {
            throw new Error("Chỉ mục DASH chứa đoạn không được hỗ trợ.");
        }
        segments.push({ offset: offset, length: length, duration: duration });
        offset += length;
    }
    return segments;
}

function dashHlsUri(text) {
    return "data:application/vnd.apple.mpegurl;base64," + CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(text));
}

function dashHlsMedia(stream, url, headers) {
    if (!/^https:\/\/[^\s"]+$/i.test(url)) throw new Error("URL đoạn DASH không hợp lệ.");
    var base = stream.SegmentBase || stream.segment_base || {};
    var init = dashRange(base.Initialization || base.initialization);
    var index = dashRange(base.indexRange || base.index_range);
    var indexSize = index.end - index.start + 1;
    if (index.start <= init.end || indexSize > 65536) throw new Error("Chỉ mục DASH vượt giới hạn kiểm tra.");
    var response = fetch(url, {
        method: "GET", stream: true, timeout: 5000,
        headers: { "Referer": headers.Referer, "User-Agent": headers["User-Agent"], "Range": "bytes=" + index.text }
    });
    var range = /^bytes (\d+-\d+)\/(\d+)$/i.exec(String(response.header("Content-Range") || ""));
    var length = String(response.header("Content-Length") || "");
    if (Number(response.status) !== 206 || !range || range[1] !== index.text ||
        (length && Number(length) !== indexSize) || Number(range[2]) > 9007199254740991) {
        throw new Error("CDN không trả đúng khoảng byte chỉ mục DASH (HTTP " + response.status + ").");
    }
    // Read the index only. The player requests initialization and media byte ranges.
    var bytes = CryptoJS.enc.Base64.parse(String(response.base64()));
    if (bytes.sigBytes !== indexSize) throw new Error("CDN trả thiếu hoặc thừa dữ liệu chỉ mục DASH.");
    var indexHex = bytes.toString(CryptoJS.enc.Hex);
    var segments = dashSegments(indexHex, index.start, Number(range[2]));
    var longest = 0, parts = [];
    segments.forEach(function (s) {
        longest = Math.max(longest, s.duration);
        parts.push("#EXTINF:" + s.duration.toFixed(6) + ",", "#EXT-X-BYTERANGE:" + s.length + "@" + s.offset, "{$media}");
    });
    var playlist = ["#EXTM3U", "#EXT-X-VERSION:8", "#EXT-X-PLAYLIST-TYPE:VOD",
        '#EXT-X-DEFINE:NAME="media",VALUE="' + url + '"',
        "#EXT-X-TARGETDURATION:" + Math.ceil(longest), "#EXT-X-MEDIA-SEQUENCE:0",
        '#EXT-X-MAP:URI="{$media}",BYTERANGE="' + (init.end - init.start + 1) + "@" + init.start + '"'
    ].concat(parts, "#EXT-X-ENDLIST").join("\n") + "\n";
    return { playlist: playlist, index: indexHex, fileSize: range[2] };
}

function dashHlsPlaylist(video, videoUrl, audio, audioUrl, headers, alternateVideoUrl, alternateAudioUrl) {
    var videoPlaylist = dashHlsMedia(video, videoUrl, headers);
    var audioPlaylist = dashHlsMedia(audio, audioUrl, headers);
    var routes = [{ video: videoPlaylist, audio: audioPlaylist }];
    if (alternateVideoUrl && alternateAudioUrl) {
        try {
            var altVideo = dashHlsMedia(video, alternateVideoUrl, headers);
            var altAudio = dashHlsMedia(audio, alternateAudioUrl, headers);
            if (altVideo.fileSize === videoPlaylist.fileSize && altVideo.index === videoPlaylist.index
                && altAudio.fileSize === audioPlaylist.fileSize && altAudio.index === audioPlaylist.index) {
                routes.push({ video: altVideo, audio: altAudio });
            }
        } catch (error) {
            // Keep the original playlist if the secondary CDN cannot be verified.
        }
    }
    var codecs = [video.codecs, audio.codecs].filter(function (codec) {
        return /^[a-z0-9.]+$/i.test(String(codec || ""));
    });
    var dimensions = video.width > 0 && video.height > 0 ? ",RESOLUTION=" + Number(video.width) + "x" + Number(video.height) : "";
    var bandwidth = (Number(video.bandwidth) || 1) + (Number(audio.bandwidth) || 0);
    var master = ["#EXTM3U", "#EXT-X-VERSION:8"];
    routes.forEach(function (route, i) {
        var group = "bili-audio-" + i;
        master.push('#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="' + group + '",NAME="Gốc",DEFAULT=YES,AUTOSELECT=YES,STABLE-RENDITION-ID="bili-audio",URI="'
            + dashHlsUri(route.audio.playlist) + '"');
        master.push("#EXT-X-STREAM-INF:BANDWIDTH=" + bandwidth + dimensions
            + (codecs.length === 2 ? ',CODECS="' + codecs.join(",") + '"' : "")
            + ',STABLE-VARIANT-ID="bili-video",AUDIO="' + group + '"',
            dashHlsUri(route.video.playlist));
    });
    return master.join("\n") + "\n";
}
