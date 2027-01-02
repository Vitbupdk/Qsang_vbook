// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/toc.js
// Tra 1 tap cho video don le; danh sach video cho Page / Playlist / Saved (Rhino ES5).
load('config.js');
load('helper.js');

function execute(url) {
    var raw = String(url || "").trim();
    if (!raw) return Response.error("URL Facebook trống.");

    var normUrl = normalizeFbUrl(raw);
    var kind = classifyFbUrl(normUrl);
    var vid = extractFbVideoId(normUrl);

    if (kind === "single_video" && !isFbShortlink(normUrl) && normUrl.indexOf("/share/") === -1) {
        var cachedDet = cacheGetJson("fb_det_v2_" + normUrl, 10 * 60 * 1000);
        var epTitle = (cachedDet && cachedDet.name) ? cachedDet.name : (vid ? ("Video #" + vid) : "Xem Video");
        var epDesc = (cachedDet && cachedDet.detail) ? cachedDet.detail : "";
        return Response.success([{
            name: epTitle,
            url: normUrl,
            description: epDesc,
            lock: false,
            pay: false
        }]);
    }

    if (/\/saved(?:\?|$|\/)/i.test(normUrl) || /\/watch\/saved/i.test(normUrl)) {
        var savedRes = fetchSavedVideosPage("");
        if (savedRes.items && savedRes.items.length > 0) {
            var sEps = [];
            var si = 0;
            for (si = 0; si < savedRes.items.length; si++) {
                sEps.push({
                    name: savedRes.items[si].name,
                    url: savedRes.items[si].link,
                    description: savedRes.items[si].description || "",
                    lock: false,
                    pay: false
                });
            }
            return Response.success(sEps);
        }
    }

    var info = resolveCanonicalFbUrl(normUrl);
    if (info.gate === "checkpoint") {
        return Response.error("Facebook đang yêu cầu xác minh (checkpoint). Đã dừng lấy danh sách video.");
    }

    if (info.kind === "single_video") {
        var meta = extractFbMetaFromHtml(info.html || "", info.finalUrl, info.videoId);
        var singleTitle = (!isGenericFbTitle(meta.title) && meta.title) ? meta.title : (info.videoId ? ("Video #" + info.videoId) : "Xem Video");
        var singleDesc = formatDuration(meta.durationSec);
        return Response.success([{
            name: singleTitle,
            url: info.finalUrl,
            description: singleDesc,
            lock: false,
            pay: false
        }]);
    }

    var html = info.html || "";
    var cards = extractVideoCardsFromHtml(html);

    if (cards.length === 0 && isWebviewFallbackEnabled() && getAuthMode() !== "guest_only") {
        var probed = probeMediaViaWebView(info.finalUrl);
        if (probed && probed.html) {
            cards = extractVideoCardsFromHtml(probed.html);
        }
    }

    if (cards.length === 0) {
        if (info.gate === "login") {
            return Response.error("Page/Playlist này yêu cầu đăng nhập Facebook để xem danh sách video.");
        }
        return Response.error("Không tìm thấy video công khai trên Page/Playlist này.");
    }

    var episodes = [];
    var i = 0;
    for (i = 0; i < cards.length; i++) {
        episodes.push({
            name: cards[i].name || ("Video " + (i + 1)),
            url: cards[i].url,
            description: cards[i].description || "",
            lock: false,
            pay: false
        });
    }
    return Response.success(episodes);
}
