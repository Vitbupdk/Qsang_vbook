// video-media-helpers.js — helper tao ClearKey DRM, danmaku cat doan va
// native video track dung chuan extension-api.md (Rhino ES5).
// File nay duoc nap bang co che thay the van ban cua vBook, khong tu nap
// them file khac ben trong.

function _cleanHex32(s) {
    return String(s || "").replace(/-/g, "").replace(/^\s+|\s+$/g, "").toLowerCase();
}

function _isHex32(s) {
    return /^[0-9a-f]{32}$/.test(s);
}

// Chuan hoa ClearKey DRM thanh { scheme: "clearkey", keys: "<kid:key,...>" }.
// Chap nhan: mang [{ kid, key }], object { kid: key }, hoac chuoi da dinh dang
// ("kid:key,kid2:key2" hoac EME JWK JSON). Tra ve null neu khong hop le.
function buildClearKeyDrm(keys) {
    if (!keys) return null;
    if (typeof keys === "string") {
        var trimmed = keys.replace(/^\s+|\s+$/g, "");
        if (!trimmed) return null;
        if (trimmed.charAt(0) === "{" || trimmed.charAt(0) === "[") {
            try {
                JSON.parse(trimmed);
                return { scheme: "clearkey", keys: trimmed };
            } catch (eJson) {
                return null;
            }
        }
        var rawLines = trimmed.split(/[\r\n,]+/);
        var normPairs = [];
        for (var p = 0; p < rawLines.length; p++) {
            var line = rawLines[p].replace(/^\s+|\s+$/g, "");
            if (!line) continue;
            var sep = line.indexOf(":");
            if (sep === -1) continue;
            var k1 = _cleanHex32(line.slice(0, sep));
            var k2 = _cleanHex32(line.slice(sep + 1));
            if (_isHex32(k1) && _isHex32(k2)) {
                normPairs.push(k1 + ":" + k2);
            }
        }
        return normPairs.length > 0 ? { scheme: "clearkey", keys: normPairs.join(",") } : null;
    }

    var pairs = [];
    if (Array.isArray(keys)) {
        for (var i = 0; i < keys.length; i++) {
            var it = keys[i];
            if (!it || typeof it !== "object") continue;
            var akid = _cleanHex32(it.kid);
            var akey = _cleanHex32(it.key);
            if (_isHex32(akid) && _isHex32(akey)) {
                pairs.push(akid + ":" + akey);
            }
        }
    } else if (typeof keys === "object") {
        var mapKeys = Object.keys(keys);
        for (var j = 0; j < mapKeys.length; j++) {
            var rawKid = mapKeys[j];
            var okid = _cleanHex32(rawKid);
            var okey = _cleanHex32(keys[rawKid]);
            if (_isHex32(okid) && _isHex32(okey)) {
                pairs.push(okid + ":" + okey);
            }
        }
    }
    return pairs.length > 0 ? { scheme: "clearkey", keys: pairs.join(",") } : null;
}

// Tao nguon danmaku cat theo doan thoi gian ({index}, {start}, {end}).
// segmentSeconds mac dinh 360 (chuan Bilibili seg.so).
function buildSegmentedDanmaku(urlTemplate, segmentSeconds, opts) {
    var tpl = String(urlTemplate || "").replace(/^\s+|\s+$/g, "");
    if (!tpl) return null;
    if (tpl.indexOf("{index}") === -1 && tpl.indexOf("{start}") === -1 && tpl.indexOf("{end}") === -1) {
        return null;
    }
    var seg = parseInt(segmentSeconds, 10);
    if (isNaN(seg) || seg <= 0) seg = 360;
    var o = opts || {};
    return {
        data: tpl,
        type: String(o.type || ""),
        label: String(o.label || "Danmaku"),
        segment: seg
    };
}

// Tao nguon danmaku don (URL, data URI, raw XML/JSON hoac mang JSON object).
function buildDanmakuSource(data, type, label) {
    if (data === null || data === undefined) return null;
    var outType = String(type || "");
    var payload;
    if (Array.isArray(data)) {
        if (data.length === 0) return null;
        payload = JSON.stringify(data);
        if (!outType) outType = "json";
    } else {
        payload = String(data);
        if (!payload) return null;
    }
    return {
        data: payload,
        type: outType,
        label: String(label || "Danmaku")
    };
}

function _inferVideoMimeType(streamUrl) {
    var lower = String(streamUrl || "").toLowerCase();
    if (lower.indexOf(".mpd") !== -1 || lower.indexOf("dash+xml") !== -1) return "application/dash+xml";
    if (lower.indexOf(".m3u8") !== -1 || lower.indexOf("mpegurl") !== -1 || lower.indexOf("#extm3u") === 0) return "application/x-mpegURL";
    if (lower.indexOf(".mp4") !== -1) return "video/mp4";
    if (lower.indexOf(".webm") !== -1) return "video/webm";
    if (lower.indexOf(".mkv") !== -1) return "video/x-matroska";
    return "";
}

// Dong goi native video track theo chuan extension-api.md.
function buildNativeVideoTrack(streamUrl, opts) {
    var url = String(streamUrl || "").replace(/^\s+|\s+$/g, "");
    if (!url) return null;
    var o = opts || {};
    var track = {
        type: "native",
        data: url,
        host: String(o.host || ""),
        mimeType: String(o.mimeType || _inferVideoMimeType(url)),
        headers: o.headers && typeof o.headers === "object" ? o.headers : {},
        timeSkip: Array.isArray(o.timeSkip) ? o.timeSkip : []
    };
    if (o.drm && typeof o.drm === "object" && o.drm.scheme && o.drm.keys) {
        track.drm = o.drm;
    }
    if (Array.isArray(o.danmaku) && o.danmaku.length > 0) {
        track.danmaku = o.danmaku;
    }
    if (Array.isArray(o.subtitles) && o.subtitles.length > 0) {
        track.subtitles = o.subtitles;
    }
    if (Array.isArray(o.audios) && o.audios.length > 0) {
        track.audios = o.audios;
    }
    return track;
}
