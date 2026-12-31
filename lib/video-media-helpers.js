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

// Nhan dien loi tran bo nho Java heap / OOM de dung retry vo ich sang CDN khac.
function isOutOfMemoryError(err) {
    var msg = err && err.message ? String(err.message) : String(err || "");
    return /OutOfMemoryError|Java heap space|Failed to allocate a \d+ byte allocation/i.test(msg);
}

// Doc cay box MP4/fMP4 tren Uint8Array trong khoang [start, end).
function parseMp4Boxes(bytes, start, end) {
    if (!bytes || typeof bytes.length !== "number") return [];
    var lo = typeof start === "number" && start >= 0 ? start : 0;
    var hi = typeof end === "number" && end <= bytes.length ? end : bytes.length;
    var out = [];
    while (lo + 8 <= hi) {
        var size = bytes[lo] * 16777216 + (bytes[lo + 1] << 16) + (bytes[lo + 2] << 8) + bytes[lo + 3];
        if (size < 8 || lo + size > hi) break;
        var boxType = String.fromCharCode(bytes[lo + 4], bytes[lo + 5], bytes[lo + 6], bytes[lo + 7]);
        out.push({ start: lo, body: lo + 8, end: lo + size, type: boxType });
        lo += size;
    }
    return out;
}

// Parse box sidx (0x73696478) tu chuoi hex DASH (ho tro version 0 va 1).
function parseMp4Sidx(hex, indexStart) {
    var s = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
    if (!s || s.length % 2 !== 0) return null;
    function readU32(offset, len) {
        return parseInt(s.substring(offset * 2, (offset + len) * 2), 16);
    }
    var bytes = s.length / 2;
    var start = 0;
    var size = 0;
    var end = 0;
    var found = false;
    while (start + 8 <= bytes) {
        size = readU32(start, 4);
        end = start + size;
        if (size < 8 || end > bytes) break;
        if (readU32(start + 4, 4) === 0x73696478) {
            found = true;
            break;
        }
        start = end;
    }
    if (!found || start + 32 > bytes || end > bytes) return null;
    var version = readU32(start + 8, 1);
    var timescale = readU32(start + 16, 4);
    var countAt = start + (version === 0 ? 30 : 38);
    if ((version !== 0 && version !== 1) || !timescale || countAt + 2 > end) return null;
    var count = readU32(countAt, 2);
    if (!count || countAt + 2 + 12 * count > end) return null;
    var firstOffset = version === 0
        ? readU32(start + 24, 4)
        : readU32(start + 28, 4) * 4294967296 + readU32(start + 32, 4);
    var offset = (Number(indexStart) || 0) + end + firstOffset;
    var segments = [];
    for (var i = 0; i < count; i++) {
        var entry = countAt + 2 + i * 12;
        var refSize = readU32(entry, 4) & 0x7fffffff;
        var subDur = readU32(entry + 4, 4);
        segments.push({ offset: offset, size: refSize, duration: subDur / timescale });
        offset += refSize;
    }
    return { timescale: timescale, firstOffset: firstOffset, segments: segments };
}

// Tai mot khoang byte Range voi If-Range/ETag va tu giam doi chunk khi gap 408/429/5xx.
function fetchRangeWithBackoff(url, opts) {
    var o = opts || {};
    var doFetch = typeof o.fetchFn === "function" ? o.fetchFn : fetch;
    var offset = typeof o.offset === "number" && o.offset >= 0 ? o.offset : 0;
    var chunkBytes = typeof o.chunkBytes === "number" && o.chunkBytes > 0 ? o.chunkBytes : 3 * 1024 * 1024;
    var minChunk = typeof o.minChunkBytes === "number" && o.minChunkBytes > 0 ? o.minChunkBytes : 256 * 1024;
    var maxAttempts = typeof o.attempts === "number" && o.attempts > 0 ? o.attempts : 3;
    var total = typeof o.total === "number" && o.total > 0 ? o.total : 0;
    var timeout = typeof o.timeout === "number" && o.timeout > 0 ? o.timeout : 15000;
    var etag = String(o.etag || "");
    var baseHeaders = o.headers && typeof o.headers === "object" ? o.headers : {};

    for (var attempt = 0; attempt < maxAttempts; attempt++) {
        var end = total ? Math.min(total - 1, offset + chunkBytes - 1) : offset + chunkBytes - 1;
        var reqHeaders = {};
        var hKeys = Object.keys(baseHeaders);
        for (var i = 0; i < hKeys.length; i++) reqHeaders[hKeys[i]] = baseHeaders[hKeys[i]];
        reqHeaders.Range = "bytes=" + offset + "-" + end;
        if (etag) reqHeaders["If-Range"] = etag;
        var res = doFetch(url, { timeout: timeout, headers: reqHeaders });
        if (res && res.ok) {
            return { response: res, offset: offset, end: end, chunkBytes: chunkBytes };
        }
        var status = Number(res && res.status || 504);
        if (attempt === maxAttempts - 1 || !/^(408|429|500|502|503|504)$/.test(String(status))) {
            throw new Error("Range HTTP " + status + " at byte " + offset);
        }
        chunkBytes = Math.max(minChunk, Math.floor(chunkBytes / 2));
        if (typeof sleep === "function" && o.skipSleep !== true) {
            sleep(300 * (attempt + 1));
        }
    }
    throw new Error("Range fetch exhausted");
}

// Xay dung mang nguon danmaku da provider (Goc + cac ban dich song song).
function buildMultiProviderDanmaku(rawCues, providers, translateFn) {
    if (!Array.isArray(rawCues) || rawCues.length === 0) return [];
    var out = [{ provider: "", type: "json", label: "Danmaku · Gốc", data: JSON.stringify(rawCues) }];
    if (!Array.isArray(providers) || typeof translateFn !== "function") return out;
    for (var i = 0; i < providers.length; i++) {
        var p = providers[i];
        if (!p || !p.id) continue;
        try {
            var translated = translateFn(rawCues, p.id);
            if (Array.isArray(translated) && translated.length === rawCues.length) {
                out.push({
                    provider: String(p.id),
                    type: "json",
                    label: String(p.label || p.id),
                    data: JSON.stringify(translated)
                });
            }
        } catch (eIgnore) {
        }
    }
    return out;
}
