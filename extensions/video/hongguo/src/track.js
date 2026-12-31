load('sign.js');
load('quality.js');
load('config.js');
load('crypto.js');
load('comment_sign.js');
load('playback_v5.js');
load('playback_api.js');
load('translate.js');
load('comment_api.js');
load('danmaku.js');
load('cenc.js');
load('dash.js');
function execute(url) {
    try {
        HG_REQUESTED_QUALITY = hongguoQualityFromUrl(url);
        url = normalizeUrl(url);
        return Response.success(resolvePlayback(url));
    } catch (e) {
        if (hongguoOutOfMemory(e)) return Response.error('VBook thiếu bộ nhớ. Hãy đóng trình phát và mở lại tập này.');
        return Response.error(String(e.message || e));
    }
}
function hongguoOutOfMemory(error) {
    return /OutOfMemoryError|Java heap space|Failed to allocate a \d+ byte allocation/i.test(String(error));
}
function hongguoSourceError(error) {
    // A new CDN or model cannot free the player's Java heap.
    if (hongguoOutOfMemory(error)) throw error;
    return error;
}
function attachDanmaku(track, series, episode, duration) {
    var choice = typeof DANMAKU_DEFAULT === 'undefined' ? '' : String(DANMAKU_DEFAULT);
    if (choice === 'Tắt' || !(duration > 0) || !isFinite(duration)) return track;
    // Put built-in QT VietPhrase first unless the user selected another source.
    var preferred = choice === 'Gốc' ? '' : choice === 'Dịch Việt · Google' ? 'google' :
        choice === 'Dịch Việt · Bing' ? 'bing' : 'vp';
    var sources = hongguoDanmakuSources(series, episode, duration, preferred);
    if (sources.length) track.danmaku = sources;
    return track;
}
function hongguoNativeMime(url) {
    var path = String(url).split(/[?#]/)[0];
    if (/\.m3u8$/i.test(path)) return 'application/x-mpegURL';
    if (/\.mpd$/i.test(path)) return 'application/dash+xml';
    return 'video/mp4';
}
function resolvePlayback(url) {
    var match = /\/player\/\d+\/(\d+|v1_[A-Za-z0-9_-]{8,128})(?:[/?#]|$)/.exec(String(url));
    if (!match) throw new Error('Liên kết tập Hongguo không hợp lệ.');
    var id = seriesId(url), episode = match[1], model, apiError, v5Error;
    if (/[?&]public_mp4=1(?:[&#]|$)/.test(url)) return hongguoPublicMp4Track(id, episode);
    // New website tokens are not numeric app item IDs; use the site's full MP4 endpoint.
    if (episode.indexOf('v1_') === 0) return hongguoPublicTokenTrack(id, episode);
    // Prefer the verified reading API before V5 routes that now return empty bodies.
    // Both app models use the same bounded CENC-to-HLS decoder.
    try {
        model = hongguoAppModel(episode);
        return resolveModelPlayback(model, id, episode);
    } catch (e) { apiError = hongguoSourceError(e); }
    try {
        model = hongguoV5Model(episode);
        return resolveModelPlayback(model, id, episode);
    } catch (e) { v5Error = hongguoSourceError(e); }
    if (model && model.hg_v5 && model.fallback_api) {
        try { return resolveModelPlayback(hongguoFallbackModel(model), id, episode); }
        catch (e) { v5Error = hongguoSourceError(e); }
    }
    var fullError;
    try {
        var full = hongguoProtectedTrack(id, episode);
        if (full) {
            var duration = full.duration;
            delete full.duration;
            return attachDanmaku(full, id, episode, duration);
        }
    } catch (e) { fullError = hongguoSourceError(e); }
    var web = getWebVideo(id, episode);
    if (web) return attachDanmaku({type: 'native', data: web.url, mimeType: hongguoNativeMime(web.url),
        headers: {'User-Agent': 'Mozilla/5.0', Referer: BASE_URL + '/'}, host: streamHost(web.url)}, id, episode, web.duration);
    throw apiError || v5Error || fullError || new Error('Hongguo chưa trả luồng phát.');
}
// Only retry read-only web metadata, within the original request timeout.
function hongguoPublicInfo(url, options) {
    options.timeout = 15000;
    var deadline = Date.now() + options.timeout;
    var response = fetch(url, options);
    if (response && (response.status === 502 || response.status === 503 || response.status === 504)) {
        var remaining = deadline - Date.now();
        if (remaining > 0) {
            options.timeout = remaining;
            return fetch(url, options);
        }
    }
    return response;
}
function hongguoPublicMp4Track(id, episode) {
    if (!/^v1_[A-Za-z0-9_-]{8,128}$/.test(episode)) {
        throw new Error('Tập này chưa có liên kết web công khai đã xác minh.');
    }
    var origin = 'https://hongguoduanju.com';
    var pageUrl = origin + '/player/' + id + '/' + episode;
    var headers = {'User-Agent': 'Mozilla/5.0', Referer: pageUrl};
    var response = hongguoPublicInfo(pageUrl, {headers: headers});
    if (!response || !response.ok) throw new Error('Không tải được trang tập Hongguo.');
    var pages = parseRouterData(String(response.text())).loaderData || {};
    var matched = Object.keys(pages).some(function(key) {
        var page = pages[key];
        return page && page.isSuccess !== false && String(page.series_id) === id && String(page.vid) === episode;
    });
    if (!matched) throw new Error('Trang nguồn không trả đúng phim và tập yêu cầu.');
    var videos = response.html().select('video[src]');
    var mediaPath = '/video/public/' + episode + '/360p.mp4';
    for (var i = 0; i < videos.size(); i++) {
        var src = String(videos.get(i).attr('src'));
        if (src === mediaPath || src === origin + mediaPath) {
            return {type: 'native', data: origin + mediaPath, mimeType: 'video/mp4', host: origin, headers: headers};
        }
    }
    throw new Error('Tập này chưa có MP4 360p công khai.');
}
function hongguoPublicTokenTrack(id, episode) {
    var pageUrl = BASE_URL + '/player/' + id + '/' + episode;
    var response = hongguoPublicInfo(pageUrl, {headers: {'User-Agent': 'Mozilla/5.0'}});
    if (!response || !response.ok) throw new Error('Không tải được trang tập Hongguo.');
    var pages = parseRouterData(String(response.text())).loaderData || {}, matched = false;
    for (var key in pages) {
        var page = pages[key];
        if (page && page.isSuccess !== false && String(page.series_id) === id && String(page.vid) === episode) matched = true;
    }
    if (!matched) throw new Error('Trang nguồn không trả đúng phim và tập yêu cầu.');
    response = hongguoPublicInfo(BASE_URL + '/api/video/protected/fallback-play-info', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: pageUrl},
        body: JSON.stringify({item_id: episode})
    });
    if (!response || !response.ok) throw new Error('Không lấy được MP4 công khai của tập Hongguo.');
    var json = JSON.parse(String(response.text())), status = (json.base_resp || {}).StatusCode;
    var media = hongguoWebMediaUrl(json, /^https:\/\/(?:[a-z0-9-]+\.)*(?:fqnovelvod|qznovelvod|douyinvod)\.com\//i);
    if ((status !== 0 && status !== '0') || !media) {
        throw new Error('Website chưa cung cấp nguồn MP4 đầy đủ cho tập này.');
    }
    return {type: 'native', data: media, mimeType: hongguoNativeMime(media), host: streamHost(media),
        headers: {'User-Agent': 'Mozilla/5.0', Referer: BASE_URL + '/'}};
}
function hongguoFallbackModel(model) {
    var fallback = model.fallback_api;
    if (fallback && typeof fallback === 'object') fallback = fallback.fallback_api;
    if (!/^https:\/\/(?:[a-z0-9-]+\.)*snssdk\.com\//i.test(String(fallback || ''))) throw new Error('API dự phòng Hongguo không hợp lệ.');
    var outer = HV_json(fetch(String(fallback), {timeout:15000,headers:{'User-Agent':'Mozilla/5.0'}}), 'API dự phòng Hongguo');
    var envelope = outer.video_info || {}, info = envelope.data;
    [envelope, info || {}].forEach(function(value) {
        ['code', 'Code', 'error_code'].forEach(function(key) { if (value[key] !== undefined && Number(value[key]) !== 0) throw new Error('API dự phòng từ chối nguồn phát.'); });
        if (value.is_trial_video !== undefined && value.is_trial_video !== false) throw new Error('API dự phòng chỉ cung cấp bản xem thử.');
    });
    if (!info || !model.video_id || String(info.video_id) !== String(model.video_id) || !info.video_list || typeof info.video_list !== 'object') throw new Error('API dự phòng chưa trả đúng video yêu cầu.');
    if (!Array.isArray(info.video_list)) info.video_list = Object.keys(info.video_list).map(function(key) { return info.video_list[key]; });
    info.hg_v5 = true;
    return info;
}
function hongguoSpadeUrl(value, seed) {
    // hongguo-desktop/play/entry.js: SHA-512 key derivation, AES-CBC URL envelope.
    var raw = decodeBase64(String(value || '').replace(/-/g, '+').replace(/_/g, '/'));
    if (raw.charCodeAt(0) !== 168) {
        var plainUrl = CryptoJS.enc.Latin1.parse(raw).toString(CryptoJS.enc.Utf8).replace(/\x00+$/, '').trim();
        if (!/^https?:\/\/(?:[a-z0-9-]+\.)*(?:qznovelvod|fqnovelvod|douyinvod)\.com\//i.test(plainUrl)) throw new Error('Địa chỉ video giải mã không hợp lệ.');
        return plainUrl;
    }
    if (raw.length < 20 || raw.charCodeAt(2) !== 1 || raw.charCodeAt(3) !== 0 || (raw.length - 4) % 16 !== 0) throw new Error('URL mã hóa Hongguo không hợp lệ.');
    var constants = CryptoJS.enc.Hex.parse('4dd4c2e6b83162090e52b3c7a6733ba41cb2462b829ab58a196b39db57177524f49baf7f08e8d68d26a72e37c1a95a2f1f05a51892aef2949732b62a38aadd58');
    var hash = CryptoJS.SHA512(CryptoJS.SHA512(CryptoJS.enc.Base64.parse(String(seed).replace(/-/g, '+').replace(/_/g, '/'))).concat(constants));
    var key = CryptoJS.lib.WordArray.create(hash.words.slice(0, 4), 16), iv = CryptoJS.lib.WordArray.create(hash.words.slice(4, 8), 16);
    var plain = CryptoJS.AES.decrypt({ciphertext:CryptoJS.enc.Latin1.parse(raw.substring(4))}, key,
        {iv:iv,mode:CryptoJS.mode.CBC,padding:CryptoJS.pad.NoPadding}).toString(CryptoJS.enc.Latin1);
    var padding = plain.charCodeAt(plain.length - 1);
    if (padding >= 1 && padding <= 16) {
        for (var i = plain.length - padding; i < plain.length; i++) if (plain.charCodeAt(i) !== padding) throw new Error('Đệm URL mã hóa Hongguo không hợp lệ.');
        plain = plain.substring(0, plain.length - padding);
    }
    var url = CryptoJS.enc.Latin1.parse(plain.replace(/\x00+$/, '')).toString(CryptoJS.enc.Utf8);
    if (!/^https?:\/\/(?:[a-z0-9-]+\.)*(?:qznovelvod|fqnovelvod|douyinvod)\.com\//i.test(url)) throw new Error('Địa chỉ video giải mã không hợp lệ.');
    return url;
}
function resolveModelPlayback(model, id, episode) {
    var streams = [];
    var encrypted = false;
    var oversized = false;
    var urlError;
    model.video_list.forEach(function(video) {
        var meta = video.video_meta || {};
        var info = meta.encrypt_info || video.encrypt_info || video;
        if (info.spade_a || info.encrypt === true || info.encrypt === 1 || info.encrypt === '1' || info.encrypt === 'true') {
            encrypted = true;
        }
        var codec = String(meta.codec_type || video.codec_type || '').toLowerCase().trim();
        if (/bytevc2|bvc2/i.test([codec,video.codec_type,video.gear_des_key,meta.gear_des_key].join(' '))) codec = 'bytevc2';
        // CENC remux adapts ByteVC2 configuration for the native VVC decoder.
        var manifest = !codec && hongguoNativeMime(video.main_url || meta.main_url) !== 'video/mp4';
        if (!manifest && !/^(h264|avc|avc1|h265|h265_hvc1|hevc|hvc1|hev1|bytevc1|bytevc2)$/.test(codec)) return;
        var links = [];
        [video.main_url || meta.main_url, video.backup_url, video.backup_url_1, video.backup_url_2, video.backup_url_3].concat(Array.isArray(video.backup_url_list) ? video.backup_url_list : []).forEach(function(value) {
            var link = String(value || '');
            if (!link) return;
            if (manifest && hongguoNativeMime(link) === 'video/mp4') return;
            try { if (!/^https?:\/\//.test(link)) link = model.key_seed ? hongguoSpadeUrl(link, model.key_seed) : decodeBase64(link); }
            catch (e) { urlError = hongguoSourceError(e); return; }
            if (/^https?:\/\//.test(link) && links.indexOf(link) < 0) links.push(link);
        });
        if (!links.length) return;
        var drm = null;
        if (info.spade_a || info.encrypt === true || info.encrypt === 1 || info.encrypt === '1' || info.encrypt === 'true') {
            var key = HV_spade(String(info.spade_a || ''));
            var kid = String(info.kid || '').replace(/-/g, '');
            if (!/^[0-9a-f]{32}$/i.test(key) || !/^[0-9a-f]{32}$/i.test(kid)) return;
            drm = {scheme: 'clearkey', keys: kid + ':' + key};
        }
        var size = Number(meta.size || video.size || 0);
        if (drm && size > HG_CENC_MAX_BYTES) { oversized = true; return; }
        streams.push({drm: drm, urls: links, size: size, avc: /^(h264|avc|avc1)$/.test(codec), bvc2: codec === 'bytevc2', height: hongguoVideoResolution(video, meta)});
    });
    streams.sort(function(a, b) {
        var preference = hongguoQualityPreference();
        var quality = preference === 'Tiết kiệm' ? 0 : hongguoQualityRank(a.height) - hongguoQualityRank(b.height);
        if (quality) return quality;
        var order = Number(!!a.drm) - Number(!!b.drm);
        if (order) return order;
        // At equal known resolutions, favor decoder compatibility; Economy stays size-first.
        if (a.drm) {
            if (preference !== 'Tiết kiệm' && a.height > 0 && a.height === b.height) {
                var codec = Number(b.avc) - Number(a.avc);
                if (codec) return codec;
            }
            return (a.size || Infinity) - (b.size || Infinity) || Number(b.avc) - Number(a.avc) || Number(a.bvc2) - Number(b.bvc2) || a.height - b.height;
        }
        return (preference === 'Tiết kiệm' ? (a.size || Infinity) - (b.size || Infinity) : 0) || Number(b.avc) - Number(a.avc) || Number(a.bvc2) - Number(b.bvc2) || b.height - a.height;
    });
    if (!streams.length && oversized) throw new Error('Các luồng CENC tương thích đều vượt giới hạn bộ nhớ native 64 MiB.');
    if (!streams.length && urlError) throw urlError;
    if (!streams.length) throw new Error(encrypted
        ? 'Nguồn CENC của tập này chưa cung cấp khóa ClearKey hợp lệ.'
        : 'Tập này chưa có luồng video tương thích với VBook.');
    var lastError;
    for (var i = 0; i < streams.length; i++) {
        var stream = streams[i];
        for (var j = 0; j < stream.urls.length; j++) {
            var result = {type: 'native', data: stream.urls[j], mimeType: hongguoNativeMime(stream.urls[j]),
                headers: {'User-Agent': 'Mozilla/5.0'}, host: streamHost(stream.urls[j])};
            if (stream.drm) {
                var pair = stream.drm.keys.split(':');
                try {
                    result.data = hongguoCencTrack(stream.urls[j], pair[1], pair[0]);
                    result.mimeType = 'application/x-mpegURL';
                } catch (e) { lastError = hongguoSourceError(e); continue; }
            }
            return attachDanmaku(result, id, episode, Number(model.video_duration));
        }
    }
    throw lastError || new Error('Không tải được các luồng Hongguo của tập này.');
}
// Public player metadata may supply a single URL or a list for each CDN field.
function hongguoWebMediaUrl(video, allowed) {
    var fields = ['main_url','backup_url','backup_url_1','backup_url_2','backup_url_3','backup_urls','backup_url_list'];
    for (var i = 0; i < fields.length; i++) {
        var field = video[fields[i]], rows = Array.isArray(field) ? field : [field];
        for (var j = 0; j < rows.length; j++) {
            if (typeof rows[j] !== 'string') continue;
            var url = rows[j].trim();
            if (allowed.test(url)) return url;
        }
    }
    return '';
}
function getWebVideo(id, vid) {
    try {
        var response = hongguoPublicInfo('https://hongguoduanju.com/player/' + id + '/' + vid, {
            headers: {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'}
        });
        if (!response || !response.ok) return '';
        var state = parseRouterData(response.text());
        var pages = state.loaderData || {};
        for (var key in pages) {
            var page = pages[key];
            if (!page || page.isSuccess === false || String(page.series_id) !== id || String(page.vid) !== vid) continue;
            // publicVideoSeo points to a ten-second preview, not the complete episode.
            var video = page.video_player_info || {};
            var media = hongguoWebMediaUrl(video, /^https?:\/\/[^\s/,]+\//i);
            if (media) return {url: media, duration: Number(video.duration)};
        }
    } catch (e) {}
    return '';
}
function decodeBase64(value) {
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var input = String(value || '').replace(/\s/g, '');
    var out = '', bits = 0, buffer = 0;
    for (var i = 0; i < input.length; i++) {
        if (input.charAt(i) === '=') break;
        var digit = alphabet.indexOf(input.charAt(i));
        if (digit < 0) return '';
        buffer = (buffer << 6) | digit;
        bits += 6;
        if (bits >= 8) { bits -= 8; out += String.fromCharCode((buffer >>> bits) & 255); }
    }
    return out;
}

function streamHost(url) { return String(url).match(/^https?:\/\/[^/]+/)[0]; }
