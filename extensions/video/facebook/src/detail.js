// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/detail.js
// Phan loai Video don le (stream / short) vs Page / Playlist (series) — Rhino ES5.
load('config.js');
load('helper.js');

function execute(url) {
    var raw = String(url || "").trim();
    if (!raw) return Response.error("URL Facebook trống.");

    var normUrl = normalizeFbUrl(raw);
    var cacheKey = "fb_det_v2_" + normUrl;
    var cached = cacheGetJson(cacheKey, 10 * 60 * 1000);
    if (cached && cached.name && cached.url) {
        pushRecentHistory({
            name: cached.name,
            link: cached.url,
            cover: cached.cover || "",
            description: cached.detail || ""
        });
        return Response.success(cached);
    }

    var info = resolveCanonicalFbUrl(normUrl);
    if (info.gate === "checkpoint") {
        return Response.error("Facebook đang yêu cầu xác minh (checkpoint). Vui lòng mở Facebook kiểm tra tài khoản.");
    }

    var html = info.html || "";
    var canonicalUrl = info.finalUrl || normUrl;

    if ((!html || info.gate === "login") && isWebviewFallbackEnabled() && getAuthMode() !== "guest_only") {
        var probed = probeMediaViaWebView(canonicalUrl);
        if (probed && probed.html) {
            html = probed.html;
        }
    }

    var meta = extractFbMetaFromHtml(html, canonicalUrl, info.videoId);
    var durText = formatDuration(meta.durationSec);

    if (info.kind === "single_video") {
        var vTitle = meta.title;
        if (!vTitle || isGenericFbTitle(vTitle)) {
            vTitle = info.videoId ? ("Facebook Video #" + info.videoId) : "Facebook Video";
        }
        var isShortClip = meta.isReel && (meta.durationSec > 0 && meta.durationSec <= 180);
        var kindLabel = isShortClip ? "Facebook Reel" : "Facebook Watch / Video";
        var detailLine = durText ? (kindLabel + " • " + durText) : kindLabel;
        if (meta.author && meta.author !== "Facebook") {
            detailLine = meta.author + " • " + detailLine;
        }

        var singlePayload = {
            name: vTitle,
            cover: normalizeCoverUrl(meta.cover),
            author: meta.author || "Facebook",
            description: meta.description || ("Mở và phát trực tiếp từ " + canonicalUrl),
            detail: detailLine,
            url: canonicalUrl,
            type: "video",
            format: isShortClip ? "short" : "stream",
            ongoing: false
        };
        cacheSetJson(cacheKey, singlePayload);
        pushRecentHistory({
            name: singlePayload.name,
            link: canonicalUrl,
            cover: singlePayload.cover,
            description: detailLine
        });
        return Response.success(singlePayload);
    }

    // Collection (Page / Videos / Reels / Playlist / Saved)
    var slug = info.pageSlug || extractFbPageSlug(canonicalUrl);
    var cTitle = meta.title;
    if (!cTitle || isGenericFbTitle(cTitle)) {
        cTitle = slug ? ("Facebook: " + slug) : "Facebook Videos";
    }
    var colPayload = {
        name: cTitle,
        cover: normalizeCoverUrl(meta.cover),
        author: meta.author || slug || "Facebook",
        description: meta.description || ("Danh sách video trên " + canonicalUrl),
        detail: "Page / Playlist Video",
        url: canonicalUrl,
        type: "video",
        format: "series",
        ongoing: true
    };
    cacheSetJson(cacheKey, colPayload);
    pushRecentHistory({
        name: colPayload.name,
        link: canonicalUrl,
        cover: colPayload.cover,
        description: colPayload.detail
    });
    return Response.success(colPayload);
}
