// chap.js — buoc 1 (chap -> track): liet ke server phat cua mot tap phim.
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function readEpParam(url) {
    var m = String(url || "").match(/[?&]ep=([^&#]+)/);
    if (!m) return "";
    try {
        return decodeURIComponent(m[1]);
    } catch (e) {
        return m[1];
    }
}

function readIdxParam(url) {
    var s = String(url || "");
    var m = s.match(/[?&]idx=(\d+)/);
    if (m) return parseInt(m[1], 10);
    m = s.match(/\/nid\/(\d+)/i);
    if (m) {
        var n = parseInt(m[1], 10) - 1;
        return n >= 0 ? n : 0;
    }
    return -1;
}

function execute(url) {
    var id = extractVodId(url);
    if (!id) return Response.error("Không xác định được mã phim từ URL: " + url);

    var r = fetchVodById(id);
    if (!r.ok) return Response.error(r.error);
    var v = r.vod;
    if (isNsfwCategory(v.type_id, v.type_id_1, v.type_name)) {
        return Response.error("Nội dung thuộc danh mục 18+ đã bị ẩn khỏi catalog chung.");
    }

    var sources = parsePlaySources(v);
    if (sources.length === 0) return Response.error("Tập phim chưa có link phát: " + url);

    var epName = readEpParam(url);
    var idx = readIdxParam(url);
    if (!epName && idx < 0) idx = 0;

    var direct = [];
    var other = [];
    var seen = {};

    function addTrack(title, streamUrl) {
        if (!streamUrl || seen[streamUrl]) return;
        seen[streamUrl] = true;
        var item = { title: title, data: streamUrl };
        if (/\.(m3u8|mp4)(\?|#|&|$)/i.test(streamUrl)) {
            direct.push(item);
        } else {
            other.push(item);
        }
    }

    var s = 0;
    if (epName) {
        for (s = 0; s < sources.length; s++) {
            var eps = sources[s].episodes;
            var localSeen = {};
            var j = 0;
            for (j = 0; j < eps.length; j++) {
                var bn = eps[j].name;
                localSeen[bn] = (localSeen[bn] || 0) + 1;
                var dn = localSeen[bn] > 1 ? (bn + " (" + localSeen[bn] + ")") : bn;
                if (dn === epName) {
                    addTrack(sources[s].name, eps[j].url);
                    break;
                }
            }
        }
    }

    if (direct.length === 0 && other.length === 0 && idx >= 0) {
        for (s = 0; s < sources.length; s++) {
            if (idx < sources[s].episodes.length) {
                addTrack(sources[s].name, sources[s].episodes[idx].url);
            }
        }
    }

    var tracks = direct.concat(other);
    if (tracks.length === 0) return Response.error("Không tìm thấy link phát cho tập này: " + url);
    return Response.success(tracks);
}
