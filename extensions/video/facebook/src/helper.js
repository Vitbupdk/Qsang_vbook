// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/helper.js
// Ham ho tro dung chung cho Facebook Video vBook extension (khong goi load o day).
// Thuan Rhino ES5: chi dung var/function, noi chuoi bang +.

function cleanText(s) {
    return String(s === undefined || s === null ? "" : s)
        .replace(/[\s\u00a0\u3000]+/g, " ")
        .trim();
}

function firstLineTitle(raw, maxLen) {
    var limit = maxLen || 110;
    var s = String(raw === undefined || raw === null ? "" : raw).trim();
    if (!s) return "";
    var lines = s.split(/\r?\n/);
    var picked = "";
    var i = 0;
    for (i = 0; i < lines.length; i++) {
        var ln = cleanText(lines[i]);
        if (ln.length >= 2) {
            picked = ln;
            break;
        }
    }
    if (!picked) picked = cleanText(s);
    if (picked.length > limit) {
        picked = picked.substring(0, limit - 3).trim() + "...";
    }
    return picked;
}

function isGenericFbTitle(title) {
    var t = cleanText(title || "").toLowerCase();
    if (!t) return true;
    return t === "facebook" ||
        t === "watch" ||
        t === "facebook watch" ||
        t === "video" ||
        t === "videos" ||
        t === "reels" ||
        t === "reel" ||
        t === "đã lưu" ||
        t === "saved" ||
        t === "log in or sign up" ||
        t === "đăng nhập hoặc đăng ký";
}

function normalizeCoverUrl(url) {
    var u = unescapeFbUrl(url || "");
    if (!u || u.indexOf("http") !== 0) return "";
    if (u.indexOf("#referrerpolicy=") === -1) {
        u += "#referrerpolicy=no-referrer";
    }
    return u;
}

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : BASE_URL;
}

function decodeHtmlEntities(s) {
    return String(s === undefined || s === null ? "" : s)
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/gi, "'")
        .replace(/&#x2F;/gi, "/")
        .replace(/&#(\d+);/g, function (_, code) {
            var n = parseInt(code, 10);
            return isNaN(n) ? _ : String.fromCharCode(n);
        })
        .replace(/&#x([0-9a-f]+);/gi, function (_, hex) {
            var n = parseInt(hex, 16);
            return isNaN(n) ? _ : String.fromCharCode(n);
        });
}

function unescapeFbUrl(raw) {
    if (!raw) return "";
    var s = String(raw);
    s = s.replace(/\\u([0-9a-fA-F]{4})/g, function (_, hex) {
        return String.fromCharCode(parseInt(hex, 16));
    });
    s = s.replace(/\\\//g, "/");
    s = s.replace(/\\"/g, '"');
    s = s.replace(/\\n/g, "");
    s = s.replace(/&amp;/g, "&");
    s = s.replace(/&lt;/g, "<");
    s = s.replace(/&gt;/g, ">");
    return s.trim();
}

function stripTrackingParams(url) {
    var qIdx = url.indexOf("?");
    if (qIdx === -1) return url;
    var hashIdx = url.indexOf("#", qIdx);
    var base = url.substring(0, qIdx);
    var query = hashIdx === -1 ? url.substring(qIdx + 1) : url.substring(qIdx + 1, hashIdx);
    var parts = query.split("&");
    var kept = [];
    var dropRe = /^(fbclid|mibextid|rdid|share_url|ref|refsrc|paipv|eav|__cft__|__tn__|notif_id|notif_t|acontext|stype|s|extid|fs|sfnsn)/i;
    var i = 0;
    for (i = 0; i < parts.length; i++) {
        var kv = parts[i];
        if (!kv) continue;
        var eq = kv.indexOf("=");
        var k = eq === -1 ? kv : kv.substring(0, eq);
        if (dropRe.test(k)) continue;
        kept.push(kv);
    }
    return kept.length > 0 ? (base + "?" + kept.join("&")) : base;
}

function normalizeFbUrl(rawUrl) {
    var u = String(rawUrl || "").trim();
    if (!u) return "";
    if (/facebook\.com\/l\.php\?/i.test(u)) {
        var lm = u.match(/[?&]u=([^&]+)/i);
        if (lm) {
            try { u = decodeURIComponent(lm[1]); } catch (e) {}
        }
    }
    if (u.indexOf("//") === 0) {
        u = "https:" + u;
    } else if (u.indexOf("http://") !== 0 && u.indexOf("https://") !== 0) {
        u = "https://" + u.replace(/^\/+/, "");
    }
    u = u.replace(/^http:\/\//i, "https://");
    u = u.replace(/^https:\/\/(m|mbasic|web|mobile|touch)\.facebook\.com\//i, "https://www.facebook.com/");
    u = stripTrackingParams(u);
    u = u.replace(/\/+$/, "");
    if (/^https:\/\/(www\.facebook\.com|fb\.watch)$/i.test(u)) u += "/";
    return u;
}

function isFbShortlink(url) {
    return /^https?:\/\/fb\.watch\//i.test(url) ||
        /facebook\.com\/share\/[vrp]\//i.test(url);
}

function extractFbVideoId(url) {
    var u = String(url || "");
    var m = u.match(/[?&]v=(\d{6,})/);
    if (m) return m[1];
    m = u.match(/\/reels?\/(\d{6,})/i);
    if (m) return m[1];
    m = u.match(/\/videos\/(?:[^\/?]+\/)?(\d{6,})/i);
    if (m) return m[1];
    m = u.match(/[?&]story_fbid=(\d{6,})/i);
    if (m) return m[1];
    m = u.match(/\/groups\/[^\/]+\/(?:posts|permalink)\/(\d{6,})/i);
    if (m) return m[1];
    return "";
}

function extractFbPageSlug(url) {
    var m = String(url || "").match(/^https?:\/\/(?:www\.)?facebook\.com\/([^\/?#]+)\/(?:videos|reels)(?:\/|$|\?)/i);
    if (m) {
        var slug = m[1].toLowerCase();
        if (slug !== "watch" && slug !== "share" && slug !== "groups" && slug !== "reel" && slug !== "reels" && slug !== "saved") {
            return m[1];
        }
    }
    m = String(url || "").match(/^https?:\/\/(?:www\.)?facebook\.com\/watch\/([^\/?#]+)\/?$/i);
    if (m) {
        var wslug = m[1].toLowerCase();
        if (wslug !== "live" && wslug !== "saved") return m[1];
    }
    return "";
}

function classifyFbUrl(url) {
    var u = normalizeFbUrl(url);
    if (isFbShortlink(u)) return "single_video";
    if (/\/reels?\/\d+/i.test(u)) return "single_video";
    if (/\/videos\/(?:[^\/?]+\/)?\d+/i.test(u)) return "single_video";
    if (/\/watch\/(?:live\/)?\?.*v=\d+/i.test(u)) return "single_video";
    if (/\/video\.php\?/i.test(u)) return "single_video";
    if (/\/(?:permalink|story)\.php\?/i.test(u)) return "single_video";
    if (/\/[^\/]+\/posts\//i.test(u)) return "single_video";
    if (/\/groups\/[^\/]+\/(?:posts|permalink)\//i.test(u)) return "single_video";
    if (/\/watch\/saved/i.test(u) || /\/saved(?:\?|$|\/)/i.test(u)) return "collection";
    if (/\/watch\/playlist/i.test(u) || /[?&]list=/i.test(u)) return "collection";
    if (/\/[^\/?#]+\/(?:videos|reels)\/?$/i.test(u)) return "collection";
    if (/\/watch\/[^\/?#]+\/?$/i.test(u)) return "collection";
    if (extractFbVideoId(u)) return "single_video";
    return "collection";
}

function hasFbSessionCookie() {
    try {
        if (typeof localCookie !== "undefined" && localCookie) {
            var ck = String(localCookie.getCookie() || "");
            return ck.indexOf("c_user=") !== -1 && ck.indexOf("xs=") !== -1;
        }
    } catch (e) {}
    return false;
}

function buildFbHeaders(isPost, extra) {
    var h = {
        "User-Agent": FB_DESKTOP_UA,
        "Accept": isPost
            ? "*/*"
            : "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
        "Cache-Control": "no-cache"
    };
    if (isPost) {
        h["Content-Type"] = "application/x-www-form-urlencoded";
        h["Origin"] = BASE_URL;
        h["Referer"] = BASE_URL + "/";
        h["Sec-Fetch-Dest"] = "empty";
        h["Sec-Fetch-Mode"] = "cors";
        h["Sec-Fetch-Site"] = "same-origin";
    } else {
        h["Sec-Fetch-Dest"] = "document";
        h["Sec-Fetch-Mode"] = "navigate";
        h["Sec-Fetch-Site"] = "none";
        h["Sec-Fetch-User"] = "?1";
        h["Upgrade-Insecure-Requests"] = "1";
    }
    if (extra) {
        for (var k in extra) {
            if (extra.hasOwnProperty(k)) h[k] = extra[k];
        }
    }
    return h;
}

function buildStreamHeaders() {
    return {
        "User-Agent": FB_DESKTOP_UA,
        "Referer": "https://www.facebook.com/",
        "Origin": "https://www.facebook.com"
    };
}

function cacheGetJson(key, ttlMs) {
    try {
        if (typeof cacheStorage === "undefined" || !cacheStorage) return null;
        var raw = cacheStorage.getItem(key);
        if (!raw) return null;
        var obj = JSON.parse(raw);
        if (!obj || !obj.ts) return null;
        if (ttlMs && (Date.now() - obj.ts > ttlMs)) return null;
        return obj.val;
    } catch (e) {}
    return null;
}

function cacheSetJson(key, val) {
    try {
        if (typeof cacheStorage === "undefined" || !cacheStorage) return;
        cacheStorage.setItem(key, JSON.stringify({ ts: Date.now(), val: val }));
    } catch (e) {}
}

function pushRecentHistory(item) {
    if (!item || !item.link) return;
    try {
        if (typeof localStorage === "undefined" || !localStorage) return;
        var raw = localStorage.getItem("fb_recent_history");
        var list = [];
        if (raw) {
            var parsed = JSON.parse(raw);
            if (parsed && parsed.length) list = parsed;
        }
        var next = [{
            name: cleanText(item.name || "Facebook Video"),
            link: String(item.link),
            cover: String(item.cover || ""),
            description: cleanText(item.description || "")
        }];
        var i = 0;
        for (i = 0; i < list.length && next.length < 30; i++) {
            if (list[i] && list[i].link && list[i].link !== item.link) {
                next.push(list[i]);
            }
        }
        localStorage.setItem("fb_recent_history", JSON.stringify(next), false);
    } catch (e) {}
}

function getRecentHistory() {
    try {
        if (typeof localStorage === "undefined" || !localStorage) return [];
        var raw = localStorage.getItem("fb_recent_history");
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        return (parsed && parsed.length) ? parsed : [];
    } catch (e) {}
    return [];
}

function isLoginOrCheckpoint(finalUrl, html) {
    var u = String(finalUrl || "").toLowerCase();
    if (u.indexOf("/checkpoint/") !== -1 || u.indexOf("/two_step_verification/") !== -1) {
        return "checkpoint";
    }
    if (u.indexOf("/login") !== -1 && u.indexOf("/watch") === -1 && u.indexOf("/reel") === -1) {
        return "login";
    }
    var h = String(html || "");
    if (!h) return "";
    if (/"USER_ID":"[1-9]\d{4,}"/.test(h) || /"ACTOR_ID":"[1-9]\d{4,}"/.test(h)) {
        if (h.indexOf("checkpoint_interstitial") !== -1) return "checkpoint";
        return "";
    }
    var hasVideoData = h.indexOf("browser_native_hd_url") !== -1 ||
        h.indexOf("browser_native_sd_url") !== -1 ||
        h.indexOf("playable_url") !== -1 ||
        h.indexOf("progressive_urls") !== -1 ||
        h.indexOf("dash_manifest") !== -1;
    if (!hasVideoData) {
        if (h.indexOf("/checkpoint/") !== -1 && h.indexOf("checkpoint_interstitial") !== -1) {
            return "checkpoint";
        }
        if (h.indexOf('id="login_form"') !== -1 || h.indexOf("login_form") !== -1) {
            return "login";
        }
    }
    return "";
}

function resolveCanonicalFbUrl(rawUrl) {
    var startUrl = normalizeFbUrl(rawUrl);
    var res = fetch(startUrl, {
        headers: buildFbHeaders(false),
        timeout: 15000
    });
    var html = "";
    var finalUrl = startUrl;
    var status = 0;
    var ok = false;
    if (res) {
        status = res.status || 0;
        ok = Boolean(res.ok);
        if (res.url) finalUrl = normalizeFbUrl(res.url);
        try { html = res.text() || ""; } catch (e) { html = ""; }
    }
    if (html) {
        var doc = null;
        try { doc = Html.parse(html); } catch (e) { doc = null; }
        if (doc) {
            var ogUrl = doc.select('meta[property="og:url"]').attr("content");
            var canon = doc.select('link[rel="canonical"]').attr("href");
            var candidate = canon || ogUrl || "";
            if (candidate && candidate.indexOf("facebook.com") !== -1) {
                if (isFbShortlink(finalUrl) || finalUrl.indexOf("/share/") !== -1) {
                    finalUrl = normalizeFbUrl(candidate);
                }
            }
            var refresh = doc.select('meta[http-equiv="refresh"]').attr("content");
            if (refresh && (isFbShortlink(finalUrl) || finalUrl.indexOf("/share/") !== -1)) {
                var rm = refresh.match(/url=(.+)$/i);
                if (rm) finalUrl = normalizeFbUrl(decodeHtmlEntities(rm[1].trim()));
            }
        }
        if (isFbShortlink(finalUrl) || finalUrl.indexOf("/share/") !== -1) {
            var jm = html.match(/window\.location\.replace\("([^"]+)"\)/i);
            if (jm) finalUrl = normalizeFbUrl(unescapeFbUrl(jm[1]));
        }
    }
    var vid = extractFbVideoId(finalUrl) || extractFbVideoId(startUrl);
    if (!vid && html) {
        var vm = html.match(/"video_id"\s*:\s*"(\d{6,})"/);
        if (vm) vid = vm[1];
    }
    var kind = classifyFbUrl(finalUrl);
    if (vid && kind === "collection" && !extractFbPageSlug(finalUrl) && finalUrl.indexOf("/saved") === -1) {
        kind = "single_video";
    }
    return {
        startUrl: startUrl,
        finalUrl: finalUrl,
        html: html,
        ok: ok,
        status: status,
        videoId: vid,
        kind: kind,
        pageSlug: extractFbPageSlug(finalUrl),
        gate: isLoginOrCheckpoint(finalUrl, html)
    };
}

function walkJsonSafe(obj, cb, depth) {
    if (!obj || typeof obj !== "object" || depth > 26) return;
    cb(obj);
    if (Array.isArray(obj)) {
        var i = 0;
        for (i = 0; i < obj.length; i++) {
            walkJsonSafe(obj[i], cb, depth + 1);
        }
    } else {
        for (var k in obj) {
            if (obj.hasOwnProperty(k)) {
                walkJsonSafe(obj[k], cb, depth + 1);
            }
        }
    }
}

function extractSjsScriptTexts(html) {
    var blobs = [];
    if (!html) return blobs;
    try {
        var doc = Html.parse(html);
        var scripts = doc.select('script[type="application/json"]');
        var i = 0;
        for (i = 0; i < scripts.size(); i++) {
            var txt = scripts.get(i).html() || "";
            if (!txt) continue;
            if (
                txt.indexOf("progressive_urls") !== -1 ||
                txt.indexOf("browser_native_") !== -1 ||
                txt.indexOf("playable_url") !== -1 ||
                txt.indexOf("dash_manifest") !== -1 ||
                txt.indexOf("manifest_xml") !== -1 ||
                txt.indexOf("hd_src") !== -1 ||
                txt.indexOf("sd_src") !== -1 ||
                txt.indexOf("video_id") !== -1 ||
                txt.indexOf('"__typename":"Video"') !== -1 ||
                txt.indexOf('"__typename": "Video"') !== -1 ||
                txt.indexOf("savable") !== -1 ||
                txt.indexOf("permalink_url") !== -1 ||
                txt.indexOf("preferred_thumbnail") !== -1
            ) {
                blobs.push(txt);
            }
        }
    } catch (e) {}
    return blobs;
}

function parseDashManifestXml(xmlStr) {
    var videos = [];
    var audios = [];
    if (!xmlStr) return { videos: videos, audios: audios };
    var xml = unescapeFbUrl(xmlStr);
    var repRe = /<Representation\b([^>]*)>([\s\S]*?)<\/Representation>/gi;
    var m;
    while ((m = repRe.exec(xml)) !== null) {
        var attrs = m[1] || "";
        var body = m[2] || "";
        var baseMatch = body.match(/<BaseURL[^>]*>([\s\S]*?)<\/BaseURL>/i);
        if (!baseMatch) continue;
        var baseUrl = decodeHtmlEntities(baseMatch[1].trim());
        if (!baseUrl || baseUrl.indexOf("http") !== 0) continue;

        var mimeM = attrs.match(/mimeType="([^"]+)"/i);
        var codecM = attrs.match(/codecs="([^"]+)"/i);
        var heightM = attrs.match(/height="(\d+)"/i);
        var bwM = attrs.match(/bandwidth="(\d+)"/i);

        var mime = mimeM ? mimeM[1].toLowerCase() : "";
        var codecs = codecM ? codecM[1].toLowerCase() : "";
        var height = heightM ? parseInt(heightM[1], 10) : 0;
        var bw = bwM ? parseInt(bwM[1], 10) : 0;

        var entry = {
            baseUrl: baseUrl,
            mimeType: mime,
            codecs: codecs,
            height: height,
            bandwidth: bw
        };
        if (mime.indexOf("video/") === 0 || height > 0) {
            videos.push(entry);
        } else if (mime.indexOf("audio/") === 0 || codecs.indexOf("mp4a") !== -1 || codecs.indexOf("opus") !== -1) {
            audios.push(entry);
        }
    }

    videos.sort(function (a, b) {
        var aAvc = a.codecs.indexOf("avc1") === 0 ? 1 : 0;
        var bAvc = b.codecs.indexOf("avc1") === 0 ? 1 : 0;
        if (aAvc !== bAvc) return bAvc - aAvc;
        if (a.height !== b.height) return b.height - a.height;
        return b.bandwidth - a.bandwidth;
    });

    audios.sort(function (a, b) {
        var aAac = a.codecs.indexOf("mp4a") !== -1 ? 1 : 0;
        var bAac = b.codecs.indexOf("mp4a") !== -1 ? 1 : 0;
        if (aAac !== bAac) return bAac - aAac;
        return b.bandwidth - a.bandwidth;
    });

    return { videos: videos, audios: audios };
}

function collectUrlByKey(text, keyName) {
    var re = new RegExp('"' + keyName + '"\\s*:\\s*"(https?:[^"]+)"', "gi");
    var m;
    while ((m = re.exec(text)) !== null) {
        var u = unescapeFbUrl(m[1]);
        if (u && u.indexOf("http") === 0) return u;
    }
    return "";
}

function extractVideoStreamsFromText(text) {
    var out = {
        hdUrl: "",
        sdUrl: "",
        dashXml: "",
        dashVideos: [],
        dashAudios: []
    };
    if (!text) return out;

    var progRe = /"progressive_url"\s*:\s*"(https?:[^"]+)"[\s\S]{0,180}?"quality"\s*:\s*"(HD|SD)"/gi;
    var pm;
    while ((pm = progRe.exec(text)) !== null) {
        var pu = unescapeFbUrl(pm[1]);
        var pq = pm[2].toUpperCase();
        if (pq === "HD" && !out.hdUrl) out.hdUrl = pu;
        if (pq === "SD" && !out.sdUrl) out.sdUrl = pu;
    }

    if (!out.hdUrl) out.hdUrl = collectUrlByKey(text, "browser_native_hd_url");
    if (!out.sdUrl) out.sdUrl = collectUrlByKey(text, "browser_native_sd_url");

    if (!out.hdUrl) out.hdUrl = collectUrlByKey(text, "playable_url_quality_hd");
    if (!out.hdUrl) out.hdUrl = collectUrlByKey(text, "hd_src_no_ratelimit");
    if (!out.hdUrl) out.hdUrl = collectUrlByKey(text, "hd_src");

    if (!out.sdUrl) out.sdUrl = collectUrlByKey(text, "playable_url");
    if (!out.sdUrl) out.sdUrl = collectUrlByKey(text, "sd_src_no_ratelimit");
    if (!out.sdUrl) out.sdUrl = collectUrlByKey(text, "sd_src");

    var dm = text.match(/"(?:dash_manifest|dash_manifest_xml_string|manifest_xml)"\s*:\s*"((?:\\.|[^"\\])+)"/);
    if (dm && dm[1]) {
        var parsed = parseDashManifestXml(dm[1]);
        if (parsed.videos.length > 0) {
            out.dashXml = dm[1];
            out.dashVideos = parsed.videos;
            out.dashAudios = parsed.audios;
        }
    }

    return out;
}

function extractStreamsFromHtml(html, videoId) {
    var blobs = extractSjsScriptTexts(html);
    var result = {
        hdUrl: "",
        sdUrl: "",
        dashXml: "",
        dashVideos: [],
        dashAudios: []
    };
    var i = 0;

    if (videoId) {
        for (i = 0; i < blobs.length; i++) {
            if (blobs[i].indexOf(videoId) === -1) continue;
            var hit = extractVideoStreamsFromText(blobs[i]);
            if (hit.hdUrl && !result.hdUrl) result.hdUrl = hit.hdUrl;
            if (hit.sdUrl && !result.sdUrl) result.sdUrl = hit.sdUrl;
            if (hit.dashVideos.length > 0 && result.dashVideos.length === 0) {
                result.dashXml = hit.dashXml;
                result.dashVideos = hit.dashVideos;
                result.dashAudios = hit.dashAudios;
            }
            if (result.hdUrl && result.sdUrl && result.dashVideos.length > 0) return result;
        }
    }

    for (i = 0; i < blobs.length; i++) {
        var any = extractVideoStreamsFromText(blobs[i]);
        if (any.hdUrl && !result.hdUrl) result.hdUrl = any.hdUrl;
        if (any.sdUrl && !result.sdUrl) result.sdUrl = any.sdUrl;
        if (any.dashVideos.length > 0 && result.dashVideos.length === 0) {
            result.dashXml = any.dashXml;
            result.dashVideos = any.dashVideos;
            result.dashAudios = any.dashAudios;
        }
        if (result.hdUrl && result.sdUrl && result.dashVideos.length > 0) return result;
    }

    if (!result.hdUrl && !result.sdUrl && result.dashVideos.length === 0 && html) {
        return extractVideoStreamsFromText(html);
    }
    return result;
}

function extractFbMetaFromHtml(html, url, targetVideoId) {
    var meta = {
        title: "",
        author: "Facebook",
        cover: "",
        description: "",
        durationSec: 0,
        isReel: /\/reels?\//i.test(String(url || "")),
        pageId: ""
    };
    if (!html) return meta;

    var vid = targetVideoId || extractFbVideoId(url);

    try {
        var doc = Html.parse(html);
        var ogTitle = decodeHtmlEntities(doc.select('meta[property="og:title"]').attr("content") || "");
        var ogDesc = decodeHtmlEntities(doc.select('meta[property="og:description"]').attr("content") || "");
        var ogImg = decodeHtmlEntities(doc.select('meta[property="og:image"]').attr("content") || "");
        var pageTitle = decodeHtmlEntities(doc.select("title").text() || "");

        var rawTitle = cleanText(ogTitle || pageTitle || "").replace(/\s*\|\s*Facebook\s*$/i, "");
        if (!isGenericFbTitle(rawTitle)) {
            meta.title = firstLineTitle(rawTitle, 110);
        }
        meta.description = cleanText(ogDesc || "");
        meta.cover = unescapeFbUrl(ogImg || "");
    } catch (e) {}

    // Deep scan JSON script blobs matching videoId (essential when logged in, since <title> is "Facebook").
    if (vid || isGenericFbTitle(meta.title) || !meta.cover) {
        var blobs = extractSjsScriptTexts(html);
        var i = 0;
        for (i = 0; i < blobs.length; i++) {
            var b = blobs[i];
            if (vid && b.indexOf(vid) === -1) continue;
            var parsed = null;
            try { parsed = JSON.parse(b); } catch (ep) { parsed = null; }
            if (!parsed) continue;
            walkJsonSafe(parsed, function (o) {
                var isMatchObj = !vid || String(o.id || "") === vid || String(o.video_id || "") === vid;
                if (isMatchObj) {
                    if (!meta.cover) {
                        var cUri = (o.preferred_thumbnail && o.preferred_thumbnail.image && o.preferred_thumbnail.image.uri) ||
                            (o.savable_image && o.savable_image.uri) ||
                            (o.thumbnailImage && o.thumbnailImage.uri) ||
                            (o.image && o.image.uri) ||
                            o.first_frame_thumbnail || "";
                        if (cUri && String(cUri).indexOf("http") === 0) meta.cover = unescapeFbUrl(cUri);
                    }
                    if (meta.author === "Facebook") {
                        var own = (o.owner && o.owner.name) ||
                            (o.creation_story && o.creation_story.actors && o.creation_story.actors[0] && o.creation_story.actors[0].name) || "";
                        if (own) meta.author = cleanText(own);
                    }
                    if (!meta.durationSec) {
                        if (o.playable_duration_in_ms) {
                            meta.durationSec = Math.round(Number(o.playable_duration_in_ms) / 1000);
                        } else if (o.playable_duration) {
                            meta.durationSec = Math.round(Number(o.playable_duration));
                        } else if (o.length_in_second) {
                            meta.durationSec = Math.round(Number(o.length_in_second));
                        }
                    }
                    if (isGenericFbTitle(meta.title)) {
                        var tCand = (o.savable_title && o.savable_title.text) ||
                            (o.title && o.title.text) ||
                            (o.creation_story && o.creation_story.message && o.creation_story.message.text) ||
                            (o.savable_description && o.savable_description.text) ||
                            o.name || "";
                        if (tCand && !isGenericFbTitle(tCand)) {
                            meta.title = firstLineTitle(tCand, 110);
                            if (!meta.description) meta.description = cleanText(tCand);
                        }
                    }
                }
                // Check story wrapper containing matching attachment media
                if (vid && o.attachments && o.attachments[0]) {
                    var att = o.attachments[0];
                    var med = att.media || (att.styles && att.styles.attachment && att.styles.attachment.media);
                    if (med && String(med.id || "") === vid) {
                        if (isGenericFbTitle(meta.title) && o.message && o.message.text) {
                            meta.title = firstLineTitle(o.message.text, 110);
                            if (!meta.description) meta.description = cleanText(o.message.text);
                        }
                        if (meta.author === "Facebook" && o.actors && o.actors[0] && o.actors[0].name) {
                            meta.author = cleanText(o.actors[0].name);
                        }
                        if (!meta.cover) {
                            var mc = (med.preferred_thumbnail && med.preferred_thumbnail.image && med.preferred_thumbnail.image.uri) ||
                                med.first_frame_thumbnail || (med.image && med.image.uri) || "";
                            if (mc) meta.cover = unescapeFbUrl(mc);
                        }
                    }
                }
            }, 0);
        }
    }

    if (!meta.cover) {
        var cm = html.match(/"preferred_thumbnail"\s*:\s*\{\s*"image"\s*:\s*\{\s*"uri"\s*:\s*"(https?:[^"]+)"/);
        if (!cm) cm = html.match(/"first_frame_thumbnail"\s*:\s*"(https?:[^"]+)"/);
        if (cm) meta.cover = unescapeFbUrl(cm[1]);
    }
    if (meta.author === "Facebook") {
        var am = html.match(/"owner"\s*:\s*\{[^{}]{0,120}"name"\s*:\s*"([^"]+)"/);
        if (am) meta.author = cleanText(unescapeFbUrl(am[1])) || "Facebook";
    }
    if (!meta.durationSec) {
        var dm = html.match(/"playable_duration_in_ms"\s*:\s*(\d+)/);
        if (dm) {
            meta.durationSec = Math.round(parseInt(dm[1], 10) / 1000);
        } else {
            var ds = html.match(/"length_in_second"\s*:\s*(\d+(?:\.\d+)?)/);
            if (ds) meta.durationSec = Math.round(parseFloat(ds[1]));
        }
    }
    var pm = html.match(/"(?:pageID|page_id|delegate_page_id)"\s*:\s*"(\d{5,})"/);
    if (pm) meta.pageId = pm[1];

    return meta;
}

function formatDuration(sec) {
    var s = parseInt(sec || 0, 10);
    if (isNaN(s) || s <= 0) return "";
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var mm = m < 10 ? ("0" + m) : String(m);
    var rr = r < 10 ? ("0" + r) : String(r);
    return h > 0 ? (h + ":" + mm + ":" + rr) : (m + ":" + rr);
}

function computeJazoest(token) {
    var s = String(token || "");
    var sum = 0;
    var i = 0;
    for (i = 0; i < s.length; i++) {
        sum += s.charCodeAt(i);
    }
    return "2" + String(sum);
}

function extractFbTokens(html) {
    var t = {
        lsd: "",
        fb_dtsg: "",
        rev: "",
        hsi: "",
        jazoest: ""
    };
    if (!html) return t;
    var m = html.match(/"LSD"[^\}]{0,80}"token"\s*:\s*"([^"]+)"/);
    if (m) t.lsd = m[1];
    m = html.match(/"DTSGInitialData"[^\}]{0,80}"token"\s*:\s*"([^"]+)"/);
    if (!m) m = html.match(/"DTSGInitData"[^\}]{0,80}"token"\s*:\s*"([^"]+)"/);
    if (m) t.fb_dtsg = m[1];
    m = html.match(/"client_revision"\s*:\s*(\d+)/);
    if (m) t.rev = m[1];
    m = html.match(/"hsi"\s*:\s*"(\d+)"/);
    if (m) t.hsi = m[1];
    m = html.match(/name="jazoest"\s+value="(\d+)"/);
    if (m) {
        t.jazoest = m[1];
    } else if (t.lsd) {
        t.jazoest = computeJazoest(t.lsd);
    }
    return t;
}

function getOrFetchFbTokens(seedUrl, forceFresh) {
    if (!forceFresh) {
        var cached = cacheGetJson("fb_gql_tokens_v1", 15 * 60 * 1000);
        if (cached && cached.lsd && cached.fb_dtsg) {
            return { tokens: cached, html: "", gate: "" };
        }
    }
    var u = seedUrl || (BASE_URL + "/saved/?filter=VIDEOS");
    var r = fetch(u, { headers: buildFbHeaders(false), timeout: 15000 });
    var html = r && r.ok ? (r.text() || "") : "";
    var gate = isLoginOrCheckpoint(r ? r.url : u, html);
    var tokens = extractFbTokens(html);
    if (tokens && tokens.lsd && tokens.fb_dtsg) {
        cacheSetJson("fb_gql_tokens_v1", tokens);
    }
    return { tokens: tokens, html: html, gate: gate };
}

function postFbGraphQL(tokens, friendlyName, docId, varsObj) {
    if (!tokens || !tokens.lsd) return { ok: false, status: 0, text: "" };
    var bodyObj = {
        "__a": "1",
        "lsd": tokens.lsd,
        "jazoest": tokens.jazoest || computeJazoest(tokens.lsd),
        "fb_api_caller_class": "RelayModern",
        "fb_api_req_friendly_name": friendlyName,
        "variables": JSON.stringify(varsObj),
        "doc_id": String(docId)
    };
    if (tokens.fb_dtsg) bodyObj["fb_dtsg"] = tokens.fb_dtsg;
    if (tokens.rev) bodyObj["__rev"] = tokens.rev;
    if (tokens.hsi) bodyObj["__hsi"] = tokens.hsi;

    var res = fetch(BASE_URL + "/api/graphql/", {
        method: "POST",
        headers: buildFbHeaders(true, {
            "X-FB-LSD": tokens.lsd,
            "X-FB-Friendly-Name": friendlyName
        }),
        body: bodyObj,
        timeout: 15000
    });
    if (!res || !res.ok) return { ok: false, status: res ? res.status : 0, text: "" };
    var text = res.text() || "";
    return { ok: true, status: res.status, text: text };
}

function fetchVideoViaGraphQL(videoId, tokens) {
    var empty = { hdUrl: "", sdUrl: "", dashXml: "", dashVideos: [], dashAudios: [] };
    if (!videoId || !tokens || !tokens.lsd) return empty;
    try {
        var r = postFbGraphQL(tokens, "CometVideoRootMediaViewerQuery", getVideoDocId(), { videoID: String(videoId) });
        if (!r.ok || !r.text) return empty;
        var text = r.text;
        if (text.indexOf("for (;;);") === 0) text = text.substring(9);
        return extractVideoStreamsFromText(text);
    } catch (e) {}
    return empty;
}

function buildSavedVideoItem(node) {
    if (!node || !node.savable) return null;
    var s = node.savable;
    var perm = normalizeFbUrl(s.savable_permalink || s.url || "");
    var isVideo = s.__typename === "Video" ||
        String(s.savable_default_category || "").toUpperCase() === "VIDEO" ||
        /\/(?:watch|reel|reels|videos)\b/i.test(perm);
    if (!isVideo) return null;

    var vid = String(s.id || extractFbVideoId(perm) || "");
    var link = vid ? (BASE_URL + "/watch/?v=" + vid) : perm;
    if (!link) return null;

    var rawTitle = (s.savable_title && s.savable_title.text) ||
        (s.title && s.title.text) ||
        (s.savable_description && s.savable_description.text) || "";
    var title = firstLineTitle(rawTitle, 110);
    if (!title || isGenericFbTitle(title)) {
        title = vid ? ("Video đã lưu #" + vid) : "Video đã lưu";
    }

    var cover = normalizeCoverUrl((s.savable_image && s.savable_image.uri) ||
        (s.savable_default_image && s.savable_default_image.uri) || "");

    var durText = formatDuration(s.playable_duration || 0);
    var channel = "";
    if (s.savable_attributes && s.savable_attributes.length) {
        var aIdx = 0;
        for (aIdx = 0; aIdx < s.savable_attributes.length; aIdx++) {
            var at = cleanText(s.savable_attributes[aIdx] && s.savable_attributes[aIdx].text || "");
            if (at && at.toLowerCase() !== "video" && at.toLowerCase() !== "reels") {
                channel = at;
                break;
            }
        }
    }
    var descParts = [];
    if (durText) descParts.push(durText);
    if (channel) descParts.push(channel);
    if (descParts.length === 0) descParts.push("Video đã lưu");

    return {
        name: title,
        link: link,
        cover: cover,
        description: descParts.join(" • "),
        tag: durText || "Đã lưu"
    };
}

function parseSavedHtmlFallback(html) {
    var items = [];
    var seen = {};
    var nextCursor = "";
    if (!html) return { items: items, nextCursor: nextCursor };

    var blobs = extractSjsScriptTexts(html);
    var i = 0;
    for (i = 0; i < blobs.length; i++) {
        if (blobs[i].indexOf("savable") === -1) continue;
        var parsed = null;
        try { parsed = JSON.parse(blobs[i]); } catch (e) { parsed = null; }
        if (!parsed) continue;
        walkJsonSafe(parsed, function (o) {
            if (o.__typename === "Save" && o.savable) {
                var card = buildSavedVideoItem(o);
                if (card && !seen[card.link]) {
                    seen[card.link] = true;
                    items.push(card);
                }
            }
            if (o.edges && o.page_info && o.page_info.has_next_page && o.page_info.end_cursor && !nextCursor) {
                var firstNode = o.edges[0] && o.edges[0].node;
                if (firstNode && firstNode.__typename === "Save") {
                    nextCursor = String(o.page_info.end_cursor);
                }
            }
        }, 0);
    }
    return { items: items, nextCursor: nextCursor };
}

function saveBelongsToCollection(node, collectionId) {
    if (!collectionId) return true;
    if (!node || !node.containing_lists) return false;
    var lists = node.containing_lists;
    if (lists.nodes && lists.nodes.length) lists = lists.nodes;
    if (lists.edges && lists.edges.length) {
        var e = 0;
        for (e = 0; e < lists.edges.length; e++) {
            var n = lists.edges[e] && lists.edges[e].node;
            if (n && String(n.id || "") === collectionId) return true;
        }
        return false;
    }
    if (lists.length) {
        var i = 0;
        for (i = 0; i < lists.length; i++) {
            var item = lists[i];
            if (item && String(item.id || "") === collectionId) return true;
        }
    }
    return false;
}

function fetchSavedCollections() {
    var cached = cacheGetJson("fb_saved_cols_v1", 15 * 60 * 1000);
    if (cached && cached.length) return cached;

    var seed = getOrFetchFbTokens(BASE_URL + "/saved/?filter=VIDEOS", false);
    if (!seed.tokens || !seed.tokens.fb_dtsg) return [];

    var res = postFbGraphQL(seed.tokens, "CometSavePrimaryNavigationQuery", FB_DEFAULT_DOC_ID_SAVED_NAV, {
        contributorRoles: ["CONTRIBUTOR"],
        scale: 1
    });
    if (!res.ok || !res.text) return [];

    var cols = [];
    var seen = {};
    var firstLine = res.text.split("\n")[0].trim();
    if (firstLine.indexOf("for (;;);") === 0) firstLine = firstLine.substring(9);
    var obj = null;
    try { obj = JSON.parse(firstLine); } catch (e) { obj = null; }
    if (!obj) return [];

    walkJsonSafe(obj, function (o) {
        if (o.__typename === "SaveList" && o.id && o.collection_title && !seen[o.id]) {
            seen[o.id] = true;
            cols.push({
                id: String(o.id),
                title: cleanText(o.collection_title),
                thumb: normalizeCoverUrl((o.collection_thumbnail_image && o.collection_thumbnail_image.uri) || "")
            });
        }
    }, 0);

    if (cols.length > 0) cacheSetJson("fb_saved_cols_v1", cols);
    return cols;
}

function fetchSavedVideosPage(cursor, collectionId) {
    var seed = getOrFetchFbTokens(BASE_URL + "/saved/?filter=VIDEOS", !cursor);
    if (seed.gate === "checkpoint") {
        return { error: "Tài khoản Facebook đang gặp checkpoint. Vui lòng kiểm tra trên trình duyệt." };
    }
    if (!seed.tokens || !seed.tokens.fb_dtsg) {
        return { error: "Bạn chưa đăng nhập Facebook trong vBook. Bấm 'Trang nguồn' để đăng nhập Facebook rồi tải lại tab Video đã lưu." };
    }

    var items = [];
    var seen = {};
    var cur = cursor || null;
    var nextCursor = "";
    var hops = 0;
    var maxHops = collectionId ? 5 : 3;

    while (hops < maxHops) {
        hops++;
        var gRes = postFbGraphQL(seed.tokens, "CometSaveDashboardAllItemsPaginationQuery", getSavedDocId(), {
            content_filter: [],
            count: 10,
            cursor: cur,
            scale: 1,
            use_case: "SAVE_DEFAULT"
        });
        if (!gRes.ok || !gRes.text) break;
        var firstLine = gRes.text.split("\n")[0].trim();
        if (firstLine.indexOf("for (;;);") === 0) firstLine = firstLine.substring(9);
        var obj = null;
        try { obj = JSON.parse(firstLine); } catch (e) { obj = null; }
        var conn = obj && obj.data && obj.data.viewer && obj.data.viewer.saver_info && obj.data.viewer.saver_info.all_saves;
        if (!conn || !conn.edges) break;

        var eIdx = 0;
        for (eIdx = 0; eIdx < conn.edges.length; eIdx++) {
            var node = conn.edges[eIdx] && conn.edges[eIdx].node;
            if (!saveBelongsToCollection(node, collectionId)) continue;
            var card = buildSavedVideoItem(node);
            if (card && !seen[card.link]) {
                seen[card.link] = true;
                items.push(card);
            }
        }
        if (conn.page_info && conn.page_info.has_next_page && conn.page_info.end_cursor) {
            nextCursor = String(conn.page_info.end_cursor);
            cur = nextCursor;
        } else {
            nextCursor = "";
            break;
        }
        if (items.length >= 6) break;
    }

    if (items.length === 0 && !cursor && !collectionId && seed.html) {
        var fb = parseSavedHtmlFallback(seed.html);
        items = fb.items;
        nextCursor = fb.nextCursor;
    }

    return { items: items, nextCursor: nextCursor, error: "" };
}

function buildWatchGqlVariables(cursor) {
    return {
        count: 8,
        cursor: cursor,
        scale: 1,
        should_include_comet_reels_seo_llm_content: false,
        should_use_stream: true,
        stream_initial_count: 1,
        useDefaultActor: false,
        video_feed_context_data: {
            arltw_feed_section_type: "FB_SHORTS_CHAINING",
            in_session_watched_video: null,
            is_async_ads_enabled: false,
            is_async_ads_headload_coupling_enabled: false,
            player_behavior: "UNIFIED_PLAYER_VDD",
            real_time_ranking_context_data: { recent_vpvs_v2: [] },
            referral_source: "fb_shorts_tab",
            request_type: "NORMAL",
            seed_video_id: null,
            shorts_search_params: {},
            surface_type: "TAB",
            tracking_code: "",
            video_channel_entry_point: "VIDEOS_TAB",
            client_viewer_session_id: "vbook-" + String(Date.now())
        },
        __relay_internal__pv__CometReels_enable_e2e_logging_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaContentContainer_comet_video_document_picture_in_picture_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaContentContainer_enable_chapters_pill_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoCometVideoMedia_comet_photosensitive_content_warning_gkrelayprovider: true,
        __relay_internal__pv__FBUnifiedVideoMediaHeaderControls_enable_chapters_pill_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaFooter_comet_enable_reels_ads_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaFooter_organic_ad_cta_on_comet_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_meta_ai_pill_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_ai_embodiment_chat_pill_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoMediaFooter_enable_video_augment_pills_gkrelayprovider: false,
        __relay_internal__pv__CometFBSeries_comet_fb_series_prototype_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoPlayerScrubber_fb_comet_vpv_heatmap_gkrelayprovider: false,
        __relay_internal__pv__FBUnifiedVideoDescriptionWithEntities_comet_translations_revamp_sync_caption_with_audio_gkrelayprovider: true,
        __relay_internal__pv__FBUnifiedVideoFeedbackBar_comet_reels_save_button_gkrelayprovider: false,
        __relay_internal__pv__usePushPipEngagementCounts_comet_video_document_picture_in_picture_gkrelayprovider: false,
        __relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider: true,
        __relay_internal__pv__FBUnifiedVideoMenu_fb_reels_ranking_debug_tool_gkrelayprovider: false,
        __relay_internal__pv__CometAudioLanguageUtils_comet_translations_revamp_preferred_languages_gkrelayprovider: true
    };
}

function parseWatchNdjson(ndjsonText) {
    var byIdx = {};
    var idxOrder = [];
    var nextCursor = "";

    function ensureSlot(idx) {
        var key = String(idx);
        if (!byIdx[key]) {
            byIdx[key] = { id: "", title: "", actor: "", cover: "", durSec: 0, perm: "" };
            idxOrder.push(key);
        }
        return byIdx[key];
    }

    function applyMediaToSlot(slot, node) {
        if (!node) return;
        var att = node.attachments && node.attachments[0];
        var m = att && (att.media || (att.styles && att.styles.attachment && att.styles.attachment.media));
        if (!m && node.video) m = node.video;
        if (m) {
            if (m.id && !slot.id) slot.id = String(m.id);
            var th = (m.preferred_thumbnail && m.preferred_thumbnail.image && m.preferred_thumbnail.image.uri) ||
                m.first_frame_thumbnail || (m.image && m.image.uri) || "";
            if (th && !slot.cover) slot.cover = th;
            if (!slot.durSec) {
                if (m.length_in_second) slot.durSec = Math.round(Number(m.length_in_second));
                else if (m.playable_duration_in_ms) slot.durSec = Math.round(Number(m.playable_duration_in_ms) / 1000);
            }
            if ((m.permalink_url || m.shareable_url) && !slot.perm) {
                slot.perm = String(m.permalink_url || m.shareable_url);
            }
            if (m.owner && m.owner.name && !slot.actor) slot.actor = cleanText(m.owner.name);
            if (m.title && m.title.text && !slot.title) slot.title = firstLineTitle(m.title.text, 110);
        }
        if (node.actors && node.actors[0] && node.actors[0].name && !slot.actor) {
            slot.actor = cleanText(node.actors[0].name);
        }
        if (node.message && node.message.text && !slot.title) {
            slot.title = firstLineTitle(node.message.text, 110);
        }
        if (node.translated_message_for_viewer && node.translated_message_for_viewer.text && !slot.title) {
            slot.title = firstLineTitle(node.translated_message_for_viewer.text, 110);
        }
    }

    var lines = String(ndjsonText || "").split("\n");
    var i = 0;
    for (i = 0; i < lines.length; i++) {
        var ln = lines[i].trim();
        if (!ln) continue;
        if (ln.indexOf("for (;;);") === 0) ln = ln.substring(9);
        var obj = null;
        try { obj = JSON.parse(ln); } catch (e) { obj = null; }
        if (!obj || !obj.data) continue;

        var d = obj.data;
        // First chunk: viewer.video_feed_unit_feed.edges[]
        var feed = d.viewer && d.viewer.video_feed_unit_feed;
        if (feed) {
            if (feed.page_info && feed.page_info.has_next_page && feed.page_info.end_cursor) {
                nextCursor = String(feed.page_info.end_cursor);
            }
            if (feed.edges && feed.edges.length) {
                var e = 0;
                for (e = 0; e < feed.edges.length; e++) {
                    if (feed.edges[e] && feed.edges[e].node) {
                        applyMediaToSlot(ensureSlot(e), feed.edges[e].node);
                    }
                }
            }
        }

        // Streamed / deferred chunks keyed by path: ["viewer","video_feed_unit_feed","edges", idx, ...]
        if (obj.path && obj.path.length >= 2) {
            if (d.page_info && d.page_info.has_next_page && d.page_info.end_cursor) {
                nextCursor = String(d.page_info.end_cursor);
            }
            if (obj.path.length >= 4 && obj.path[2] === "edges") {
                var edgeIdx = obj.path[3];
                var slot = ensureSlot(edgeIdx);
                if (obj.path.length === 4 && d.node) {
                    applyMediaToSlot(slot, d.node);
                } else {
                    applyMediaToSlot(slot, d);
                }
            }
        }
    }

    var items = [];
    var seen = {};
    for (i = 0; i < idxOrder.length; i++) {
        var s = byIdx[idxOrder[i]];
        if (!s || !s.id || seen[s.id]) continue;
        seen[s.id] = true;
        var durText = formatDuration(s.durSec);
        var title = s.title;
        if (!title || isGenericFbTitle(title)) {
            title = s.actor ? (s.actor + " — Video") : ("Facebook Watch #" + s.id);
        }
        var descParts = [];
        if (durText) descParts.push(durText);
        if (s.actor) descParts.push(s.actor);
        items.push({
            name: title,
            link: BASE_URL + "/watch/?v=" + s.id,
            cover: normalizeCoverUrl(s.cover),
            description: descParts.join(" • ") || "Facebook Watch",
            tag: durText || "Watch"
        });
    }
    return { items: items, nextCursor: nextCursor };
}

function fetchWatchFeedPage(cursor) {
    var cur = cursor || "";
    var seed = getOrFetchFbTokens(BASE_URL + "/watch/", !cur);
    if (seed.gate === "checkpoint") {
        return { error: "Tài khoản Facebook đang gặp checkpoint. Vui lòng kiểm tra trên trình duyệt." };
    }
    if (!seed.tokens || !seed.tokens.fb_dtsg) {
        return { error: "Bạn chưa đăng nhập Facebook trong vBook. Bấm 'Trang nguồn' để đăng nhập rồi tải lại." };
    }

    if (!cur && seed.html) {
        var cm = seed.html.match(/"end_cursor":"([^"]{40,})"/);
        if (cm) cur = cm[1];
    }

    if (cur) {
        var gRes = postFbGraphQL(seed.tokens, "FBUnifiedVideoContainerQuery", getWatchDocId(), buildWatchGqlVariables(cur));
        if (gRes.ok && gRes.text) {
            var parsed = parseWatchNdjson(gRes.text);
            if (parsed.items.length > 0) {
                return { items: parsed.items, nextCursor: parsed.nextCursor, error: "" };
            }
        }
    }

    // Fallback to Home feed videos if Watch GraphQL returned empty.
    if (!cursor) {
        var homeFb = fetchHomeFeedVideos();
        if (homeFb.items && homeFb.items.length > 0) {
            return { items: homeFb.items, nextCursor: "", error: "" };
        }
    }
    return { items: [], nextCursor: "", error: "Không tải được danh sách Watch (thử tải lại hoặc mở tab Video đã lưu)." };
}

function fetchHomeFeedVideos() {
    var res = fetch(BASE_URL + "/", { headers: buildFbHeaders(false), timeout: 15000 });
    if (!res || !res.ok) return { items: [], error: "Không tải được Bảng tin Facebook." };
    var html = res.text() || "";
    var gate = isLoginOrCheckpoint(res.url || BASE_URL, html);
    if (gate === "checkpoint") return { items: [], error: "Facebook đang yêu cầu checkpoint." };
    if (gate === "login") return { items: [], error: "Cần đăng nhập Facebook trong 'Trang nguồn' để xem Bảng tin Video." };

    var items = [];
    var seen = {};
    var blobs = extractSjsScriptTexts(html);
    var i = 0;
    for (i = 0; i < blobs.length && items.length < 25; i++) {
        var parsed = null;
        try { parsed = JSON.parse(blobs[i]); } catch (e) { parsed = null; }
        if (!parsed) continue;
        walkJsonSafe(parsed, function (o) {
            if (items.length >= 25) return;
            var med = null;
            var msgText = "";
            var actorName = "";
            if (o.attachments && o.attachments[0]) {
                var att = o.attachments[0];
                med = att.media || (att.styles && att.styles.attachment && att.styles.attachment.media);
                if (med && med.__typename === "Video" && med.id) {
                    msgText = (o.message && o.message.text) || (att.title_with_entities && att.title_with_entities.text) || "";
                    actorName = (o.actors && o.actors[0] && o.actors[0].name) || "";
                } else {
                    med = null;
                }
            } else if (o.__typename === "Video" && o.id) {
                med = o;
                msgText = (o.title && o.title.text) || (o.savable_title && o.savable_title.text) ||
                    (o.creation_story && o.creation_story.message && o.creation_story.message.text) || o.name || "";
                actorName = (o.owner && o.owner.name) ||
                    (o.creation_story && o.creation_story.actors && o.creation_story.actors[0] && o.creation_story.actors[0].name) || "";
            }
            if (!med || !med.id || seen[med.id]) return;

            var cover = (med.preferred_thumbnail && med.preferred_thumbnail.image && med.preferred_thumbnail.image.uri) ||
                med.first_frame_thumbnail || (med.thumbnailImage && med.thumbnailImage.uri) ||
                (med.image && med.image.uri) || "";
            var durSec = med.playable_duration_in_ms
                ? Math.round(Number(med.playable_duration_in_ms) / 1000)
                : Math.round(Number(med.length_in_second || med.playable_duration || 0));
            if (!cover && !msgText && !durSec) return;

            seen[med.id] = true;
            var title = firstLineTitle(msgText, 110);
            if (!title || isGenericFbTitle(title)) {
                title = actorName ? (actorName + " — Video") : ("Facebook Video #" + med.id);
            }
            var durText = formatDuration(durSec);
            var descParts = [];
            if (durText) descParts.push(durText);
            if (actorName) descParts.push(actorName);
            items.push({
                name: title,
                link: BASE_URL + "/watch/?v=" + med.id,
                cover: normalizeCoverUrl(cover),
                description: descParts.join(" • ") || "Bảng tin Facebook",
                tag: durText || "Video"
            });
        }, 0);
    }
    return { items: items, error: "" };
}

function extractSearchVideosFromHtml(html) {
    var items = [];
    var seen = {};
    if (!html) return items;

    var blobs = extractSjsScriptTexts(html);
    var i = 0;
    for (i = 0; i < blobs.length && items.length < 30; i++) {
        var b = blobs[i];
        if (b.indexOf("comet_sections") === -1 && b.indexOf("attachments") === -1) continue;
        var parsed = null;
        try { parsed = JSON.parse(b); } catch (e) { parsed = null; }
        if (!parsed) continue;
        walkJsonSafe(parsed, function (o) {
            if (items.length >= 30) return;
            if (!o.comet_sections || !o.comet_sections.content) return;
            var story = o.comet_sections.content.story || o;
            var msg = (story.comet_sections && story.comet_sections.message && story.comet_sections.message.story && story.comet_sections.message.story.message && story.comet_sections.message.story.message.text) ||
                (story.message && story.message.text) || "";
            var actor = (story.actors && story.actors[0] && story.actors[0].name) ||
                (o.comet_sections.context_layout && o.comet_sections.context_layout.story && o.comet_sections.context_layout.story.comet_sections && o.comet_sections.context_layout.story.comet_sections.actor_photo && o.comet_sections.context_layout.story.comet_sections.actor_photo.story && o.comet_sections.context_layout.story.comet_sections.actor_photo.story.actors && o.comet_sections.context_layout.story.comet_sections.actor_photo.story.actors[0] && o.comet_sections.context_layout.story.comet_sections.actor_photo.story.actors[0].name) || "";

            // Walk only this story subtree to merge Video id, cover, duration, owner.
            var foundId = "";
            var foundCover = "";
            var foundDur = 0;
            walkJsonSafe(story, function (sub) {
                var medCand = (sub.__typename === "Video" && sub.id)
                    ? sub
                    : ((sub.media && sub.media.__typename === "Video" && sub.media.id) ? sub.media : null);
                if (medCand) {
                    if (!foundId) foundId = String(medCand.id);
                    if (!actor && medCand.owner && medCand.owner.name) actor = cleanText(medCand.owner.name);
                    if (!msg && medCand.title && medCand.title.text) msg = medCand.title.text;
                    if (!foundDur) {
                        if (medCand.playable_duration_in_ms) foundDur = Math.round(Number(medCand.playable_duration_in_ms) / 1000);
                        else if (medCand.length_in_second || medCand.playable_duration) foundDur = Math.round(Number(medCand.length_in_second || medCand.playable_duration));
                    }
                    if (!foundCover) {
                        var mc = (medCand.preferred_thumbnail && medCand.preferred_thumbnail.image && medCand.preferred_thumbnail.image.uri) ||
                            medCand.first_frame_thumbnail || (medCand.thumbnailImage && medCand.thumbnailImage.uri) ||
                            (medCand.image && medCand.image.uri) || "";
                        if (mc && String(mc).indexOf("http") === 0) foundCover = mc;
                    }
                }
                if (!foundCover && sub.preferred_thumbnail && sub.preferred_thumbnail.image && sub.preferred_thumbnail.image.uri) {
                    foundCover = String(sub.preferred_thumbnail.image.uri);
                }
                if (!foundCover && sub.first_frame_thumbnail && String(sub.first_frame_thumbnail).indexOf("http") === 0) {
                    foundCover = String(sub.first_frame_thumbnail);
                }
            }, 0);
            if (!foundId || seen[foundId]) return;

            seen[foundId] = true;
            var durText = formatDuration(foundDur);
            var title = firstLineTitle(msg, 110);
            if (!title || isGenericFbTitle(title)) {
                title = actor ? (actor + " — Video #" + foundId) : ("Video #" + foundId);
            }
            var descParts = [];
            if (durText) descParts.push(durText);
            if (actor) descParts.push(actor);
            items.push({
                name: title,
                link: BASE_URL + "/watch/?v=" + foundId,
                cover: normalizeCoverUrl(foundCover),
                description: descParts.join(" • ") || "Tìm kiếm Facebook",
                tag: durText || "Video"
            });
        }, 0);
    }
    return items;
}

function fetchHomeFeedPage(cursor) {
    if (cursor && cursor.indexOf("wf:") === 0) {
        var wfNext = fetchWatchFeedPage(cursor.substring(3));
        return {
            items: wfNext.items || [],
            nextCursor: wfNext.nextCursor ? ("wf:" + wfNext.nextCursor) : "",
            error: wfNext.error || ""
        };
    }

    var homeRes = fetchHomeFeedVideos();
    var merged = [];
    var seen = {};
    var i = 0;
    if (homeRes.items && homeRes.items.length) {
        for (i = 0; i < homeRes.items.length; i++) {
            var it = homeRes.items[i];
            if (it && it.link && !seen[it.link]) {
                seen[it.link] = true;
                merged.push(it);
            }
        }
    }

    // Noi tiep ngay bang Watch feed de Trang 1 co 12-14 video va phan trang vo han.
    var wRes = fetchWatchFeedPage("");
    if (wRes.items && wRes.items.length) {
        for (i = 0; i < wRes.items.length; i++) {
            var wit = wRes.items[i];
            if (wit && wit.link && !seen[wit.link]) {
                seen[wit.link] = true;
                merged.push(wit);
            }
        }
    }

    return {
        items: merged,
        nextCursor: wRes.nextCursor ? ("wf:" + wRes.nextCursor) : "",
        error: merged.length > 0 ? "" : (homeRes.error || wRes.error || "")
    };
}

function searchFacebookVideos(queryStr) {
    if (getAuthMode() === "guest_only") {
        return { items: [], error: "Tìm kiếm video Facebook cần phiên đăng nhập trong 'Trang nguồn'." };
    }
    var q = cleanText(queryStr || "");
    if (!q) return { items: [], error: "Từ khóa tìm kiếm trống." };

    var searchUrl = BASE_URL + "/search/videos/?q=" + encodeURIComponent(q);
    var res = fetch(searchUrl, {
        headers: buildFbHeaders(false),
        timeout: 20000
    });
    if (!res || !res.ok) {
        return { items: [], error: "Không tải được tìm kiếm Facebook (HTTP " + (res ? res.status : 0) + ")." };
    }
    var html = res.text() || "";
    var gate = isLoginOrCheckpoint(res.url || searchUrl, html);
    if (gate === "checkpoint") {
        return { items: [], error: "Tài khoản Facebook đang gặp checkpoint. Đã dừng để bảo vệ tài khoản." };
    }

    var results = extractSearchVideosFromHtml(html);
    if (results.length === 0) {
        var fallbackCards = extractVideoCardsFromHtml(html);
        var k = 0;
        for (k = 0; k < fallbackCards.length; k++) {
            results.push({
                name: fallbackCards[k].name,
                link: fallbackCards[k].url,
                cover: "",
                description: fallbackCards[k].description || "Facebook Video"
            });
        }
    }
    if (results.length === 0 && gate === "login") {
        return { items: [], error: "Tìm kiếm & phân loại video Facebook cần đăng nhập trong 'Trang nguồn'." };
    }
    return { items: results, error: "" };
}

function fetchTopicVideosPage(topicKey, pageStr) {
    var topic = findTopicByKey(topicKey);
    if (!topic) return { items: [], nextCursor: "", error: "Không tìm thấy danh mục: " + topicKey };
    var idx = parseInt(pageStr || "0", 10);
    if (isNaN(idx) || idx < 0) idx = 0;
    if (idx >= topic.queries.length) return { items: [], nextCursor: "", error: "" };

    var res = searchFacebookVideos(topic.queries[idx]);
    var next = (idx + 1 < topic.queries.length) ? String(idx + 1) : "";
    return {
        items: res.items || [],
        nextCursor: (res.items && res.items.length > 0) ? next : "",
        error: res.error || ""
    };
}

function fetchLiveFeedPage(pageStr) {
    var idx = parseInt(pageStr || "0", 10);
    if (isNaN(idx) || idx < 0) idx = 0;

    var items = [];
    var seen = {};
    var i = 0;

    if (idx === 0) {
        var res = fetch(BASE_URL + "/watch/live/", { headers: buildFbHeaders(false), timeout: 15000 });
        var html = res && res.ok ? (res.text() || "") : "";
        if (html) {
            var blobs = extractSjsScriptTexts(html);
            for (i = 0; i < blobs.length && items.length < 15; i++) {
                var parsed = null;
                try { parsed = JSON.parse(blobs[i]); } catch (e) { parsed = null; }
                if (!parsed) continue;
                walkJsonSafe(parsed, function (o) {
                    if (items.length >= 15) return;
                    if (o.attachments && o.attachments[0]) {
                        var att = o.attachments[0];
                        var med = att.media || (att.styles && att.styles.attachment && att.styles.attachment.media);
                        if (med && med.id && !seen[med.id]) {
                            var cover = (med.preferred_thumbnail && med.preferred_thumbnail.image && med.preferred_thumbnail.image.uri) ||
                                med.first_frame_thumbnail || (med.image && med.image.uri) || "";
                            var actor = (o.actors && o.actors[0] && o.actors[0].name) || (med.owner && med.owner.name) || "";
                            var msg = (o.message && o.message.text) || (med.title && med.title.text) || med.name || "";
                            if (cover || actor || msg) {
                                seen[med.id] = true;
                                var title = firstLineTitle(msg, 110);
                                if (!title || isGenericFbTitle(title)) {
                                    title = actor ? ("🔴 LIVE • " + actor) : ("🔴 Livestream #" + med.id);
                                }
                                items.push({
                                    name: title,
                                    link: BASE_URL + "/watch/?v=" + med.id,
                                    cover: normalizeCoverUrl(cover),
                                    description: actor ? ("Đang phát trực tiếp • " + actor) : "Facebook Live",
                                    tag: "LIVE"
                                });
                            }
                        }
                    }
                }, 0);
            }
        }
    }

    var liveQueries = ["phát trực tiếp livestream đang phát", "livestream game nhạc bóng đá trực tiếp", "trực tiếp bán hàng giải trí live"];
    if (items.length < 6 && idx < liveQueries.length) {
        var sr = searchFacebookVideos(liveQueries[idx]);
        if (sr.items && sr.items.length) {
            for (i = 0; i < sr.items.length; i++) {
                var si = sr.items[i];
                if (si && si.link && !seen[si.link]) {
                    seen[si.link] = true;
                    si.tag = si.tag || "LIVE";
                    items.push(si);
                }
            }
        }
    }

    var next = (idx + 1 < liveQueries.length && items.length > 0) ? String(idx + 1) : "";
    return {
        items: items,
        nextCursor: next,
        error: items.length > 0 ? "" : "Hiện không tải được danh sách Livestream (kiểm tra đăng nhập trong 'Trang nguồn')."
    };
}

function fetchSavedAndFollowedPages() {
    var items = [];
    var seen = {};
    var i = 0;

    // 1. Custom SAVED_PAGES from static config.
    var customPages = getSavedPagesList();
    for (i = 0; i < customPages.length; i++) {
        var u = normalizeFbUrl(customPages[i]);
        if (!u || seen[u]) continue;
        seen[u] = true;
        var slug = extractFbPageSlug(u) || u;
        items.push({
            name: slug,
            link: u,
            cover: "",
            description: "Page / Playlist đã cấu hình trong Cài đặt",
            tag: "Page"
        });
    }

    // 2. Auto-extract creator Pages from user's Facebook Saved Videos (/watch/saved/).
    var cachedPages = cacheGetJson("fb_saved_creators_v1", 15 * 60 * 1000);
    if (cachedPages && cachedPages.length) {
        for (i = 0; i < cachedPages.length; i++) {
            if (!seen[cachedPages[i].link]) {
                seen[cachedPages[i].link] = true;
                items.push(cachedPages[i]);
            }
        }
    } else if (hasFbSessionCookie()) {
        var wsRes = fetch(BASE_URL + "/watch/saved/", { headers: buildFbHeaders(false), timeout: 15000 });
        var wsHtml = wsRes && wsRes.ok ? (wsRes.text() || "") : "";
        var extracted = [];
        if (wsHtml) {
            var blobs = extractSjsScriptTexts(wsHtml);
            for (i = 0; i < blobs.length && extracted.length < 25; i++) {
                if (blobs[i].indexOf("uri_token") === -1 && blobs[i].indexOf("owner") === -1) continue;
                var parsed = null;
                try { parsed = JSON.parse(blobs[i]); } catch (e) { parsed = null; }
                if (!parsed) continue;
                walkJsonSafe(parsed, function (o) {
                    if (extracted.length >= 25) return;
                    if (o.owner && o.owner.name && (o.owner.uri_token || o.owner.id || o.owner.url)) {
                        var own = o.owner;
                        var token = own.uri_token || own.id || "";
                        var pUrl = own.url ? normalizeFbUrl(own.url) : (token ? (BASE_URL + "/" + token + "/videos") : "");
                        if (pUrl && pUrl.indexOf("/videos") === -1 && pUrl.indexOf("/reels") === -1 && pUrl.indexOf("profile.php") === -1) {
                            pUrl = pUrl.replace(/\/+$/, "") + "/videos";
                        }
                        if (!pUrl || seen[pUrl]) return;
                        seen[pUrl] = true;
                        var pic = (own.profile_picture && own.profile_picture.uri) ||
                            (o.image && o.image.uri) || "";
                        var card = {
                            name: cleanText(own.name),
                            link: pUrl,
                            cover: normalizeCoverUrl(pic),
                            description: "Kênh từ Video đã lưu của bạn • Bấm để xem danh sách video",
                            tag: "Kênh"
                        };
                        extracted.push(card);
                        items.push(card);
                    }
                }, 0);
            }
        }
        if (extracted.length > 0) cacheSetJson("fb_saved_creators_v1", extracted);
    }

    // 3. Fallback featured pages if empty.
    if (items.length === 0) {
        for (i = 0; i < FB_FEATURED_PAGES.length; i++) {
            var fp = FB_FEATURED_PAGES[i];
            items.push({
                name: fp.name,
                link: fp.url,
                cover: "",
                description: fp.description + " (thêm Page riêng ở Cài đặt > SAVED_PAGES)",
                tag: "Page"
            });
        }
    }
    return items;
}

function extractVideoCardsFromHtml(html) {
    var cards = [];
    var seen = {};
    if (!html) return cards;

    // 1. Parse JSON blobs for structured video entries.
    var blobs = extractSjsScriptTexts(html);
    var i = 0;
    var scanPatterns = [
        /"__typename"\s*:\s*"Video"\s*,\s*"id"\s*:\s*"(\d{6,})"/g,
        /"video_id"\s*:\s*"(\d{6,})"/g
    ];
    for (i = 0; i < blobs.length; i++) {
        var pIdx = 0;
        for (pIdx = 0; pIdx < scanPatterns.length; pIdx++) {
            var re = scanPatterns[pIdx];
            re.lastIndex = 0;
            var m;
            while ((m = re.exec(blobs[i])) !== null) {
                var vid = m[1];
                if (seen[vid]) continue;
                seen[vid] = true;
                var sliceStart = Math.max(0, m.index - 250);
                var sliceEnd = Math.min(blobs[i].length, m.index + 650);
                var ctx = blobs[i].substring(sliceStart, sliceEnd);
                var tm = ctx.match(/"savable_title"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/) ||
                    ctx.match(/"title"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/) ||
                    ctx.match(/"message"\s*:\s*\{\s*"text"\s*:\s*"([^"]+)"/) ||
                    ctx.match(/"name"\s*:\s*"([^"]+)"/);
                var title = tm ? firstLineTitle(unescapeFbUrl(tm[1]), 110) : ("Video #" + vid);
                if (!title || isGenericFbTitle(title)) title = "Video #" + vid;
                var dm = ctx.match(/"playable_duration_in_ms"\s*:\s*(\d+)/);
                var dur = "";
                if (dm) {
                    dur = formatDuration(Math.round(parseInt(dm[1], 10) / 1000));
                } else {
                    var ds = ctx.match(/"(?:length_in_second|playable_duration)"\s*:\s*(\d+(?:\.\d+)?)/);
                    if (ds) dur = formatDuration(Math.round(parseFloat(ds[1])));
                }
                var isReelCard = ctx.indexOf("\\/reel\\/") !== -1 || ctx.indexOf("/reel/" + vid) !== -1;
                cards.push({
                    id: vid,
                    name: title,
                    url: isReelCard ? (BASE_URL + "/reel/" + vid) : (BASE_URL + "/watch/?v=" + vid),
                    description: dur
                });
                if (cards.length >= 60) return cards;
            }
        }
    }

    if (cards.length < 5) {
        var plRe = /"permalink_url"\s*:\s*"([^"]*(?:videos|reel|watch)[^"]*)"/gi;
        var pm;
        while ((pm = plRe.exec(html)) !== null && cards.length < 60) {
            var pUrl = normalizeFbUrl(unescapeFbUrl(pm[1]));
            var pid = extractFbVideoId(pUrl);
            if (!pid || seen[pid]) continue;
            seen[pid] = true;
            cards.push({
                id: pid,
                name: "Video #" + pid,
                url: /\/reel\//i.test(pUrl) ? (BASE_URL + "/reel/" + pid) : (BASE_URL + "/watch/?v=" + pid),
                description: ""
            });
        }
    }

    try {
        var doc = Html.parse(html);
        var links = doc.select('a[href*="/videos/"], a[href*="/reel/"], a[href*="/watch/?v="]');
        for (i = 0; i < links.size() && cards.length < 60; i++) {
            var el = links.get(i);
            var href = el.attr("href") || "";
            if (!href) continue;
            if (href.indexOf("http") !== 0) href = BASE_URL + (href.indexOf("/") === 0 ? "" : "/") + href;
            href = normalizeFbUrl(href);
            var id = extractFbVideoId(href);
            if (!id || seen[id]) continue;
            seen[id] = true;
            var label = firstLineTitle(el.attr("aria-label") || el.text() || ("Video #" + id), 110);
            cards.push({
                id: id,
                name: label || ("Video #" + id),
                url: /\/reel\//i.test(href) ? (BASE_URL + "/reel/" + id) : (BASE_URL + "/watch/?v=" + id),
                description: ""
            });
        }
    } catch (e) {}

    return cards;
}

function isUsefulMediaUrl(u) {
    if (!u || u.indexOf("http") !== 0) return false;
    var low = u.toLowerCase();
    if (low.indexOf("fbcdn.net") === -1) return false;
    if (low.indexOf(".mp4") === -1 && low.indexOf("/v/t42.") === -1 && low.indexOf("/o1/v/") === -1) {
        return false;
    }
    if (low.indexOf("bytestart=") !== -1 && low.indexOf("byteend=") !== -1) {
        return false;
    }
    return true;
}

function probeMediaViaWebView(targetUrl) {
    var out = { hdUrl: "", sdUrl: "", html: "", mediaUrls: [] };
    if (!isWebviewFallbackEnabled()) return out;
    var browser = null;
    try {
        browser = Engine.newBrowser();
        if (!browser) return out;
        browser.setUserAgent(FB_DESKTOP_UA);
        browser.block([
            ".*\\.(png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|css)(\\?.*)?$",
            ".*facebook\\.com/(ajax/bz|tr|logging|common/referer_frame).*"
        ]);
        browser.launchAsync(targetUrl);
        browser.waitUrl([".*fbcdn\\.net/.*\\.mp4.*", ".*fbcdn\\.net/.*/o1/v/.*"], 12000);

        try {
            var doc = browser.html(1200);
            if (doc) out.html = doc.html() || "";
        } catch (e1) {}

        try {
            var jsCode = "(function(){try{" +
                "var list=[];var vs=document.querySelectorAll('video');" +
                "for(var i=0;i<vs.length;i++){if(vs[i].currentSrc&&vs[i].currentSrc.indexOf('http')===0)list.push(vs[i].currentSrc);" +
                "if(vs[i].src&&vs[i].src.indexOf('http')===0)list.push(vs[i].src);}" +
                "_callNativeFunction(JSON.stringify(['putVariable','fb_videos',JSON.stringify(list)]));" +
                "}catch(e){}})();''";
            browser.callJs(jsCode, 4000);
            var rawVars = browser.getVariable("fb_videos");
            if (rawVars) {
                var parsedVars = JSON.parse(rawVars);
                if (parsedVars && parsedVars.length) {
                    var j = 0;
                    for (j = 0; j < parsedVars.length; j++) {
                        if (isUsefulMediaUrl(parsedVars[j])) out.mediaUrls.push(parsedVars[j]);
                    }
                }
            }
        } catch (e2) {}

        try {
            var reqUrls = browser.urls() || [];
            var k = 0;
            for (k = 0; k < reqUrls.length; k++) {
                var ru = String(reqUrls[k] || "");
                if (isUsefulMediaUrl(ru)) out.mediaUrls.push(ru);
            }
        } catch (e3) {}

        if (out.mediaUrls.length > 0) {
            out.hdUrl = out.mediaUrls[0];
        }
    } catch (e) {}
    finally {
        if (browser) {
            try { browser.close(); } catch (ec) {}
        }
    }
    return out;
}

function fetchViaBridge(targetUrl, mode) {
    var base = getBridgeUrl();
    if (!base) return null;
    try {
        var hdrs = { "Content-Type": "application/json", "Accept": "application/json" };
        var tok = getBridgeToken();
        if (tok) hdrs["Authorization"] = "Bearer " + tok;
        var res = fetch(base + "/resolve", {
            method: "POST",
            headers: hdrs,
            body: JSON.stringify({ url: targetUrl, quality: mode || "auto_hd" }),
            timeout: 25000
        });
        if (!res || !res.ok) return null;
        var json = JSON.parse(res.text());
        if (!json || !json.videoUrl) return null;
        return json;
    } catch (e) {}
    return null;
}
