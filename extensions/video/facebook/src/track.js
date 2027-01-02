// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/track.js
// Pipeline 6 tang giai stream tuoi luc bam Play (Rhino ES5).
load('config.js');
load('helper.js');

function buildNativeMp4Response(videoUrl, audioUrl) {
    var hdrs = buildStreamHeaders();
    var payload = {
        type: "native",
        data: videoUrl,
        host: originOf(videoUrl),
        mimeType: "video/mp4",
        headers: hdrs,
        timeSkip: []
    };
    if (audioUrl) {
        payload.audios = [{
            title: "Audio gốc",
            label: "Audio gốc",
            language: "und",
            type: "audio/mp4",
            data: audioUrl,
            headers: hdrs
        }];
    }
    return Response.success(payload);
}

function selectBestFromStreams(streams, mode) {
    if (!streams) return null;
    if (mode === "dash_best") {
        if (streams.dashVideos && streams.dashVideos.length > 0) {
            return {
                videoUrl: streams.dashVideos[0].baseUrl,
                audioUrl: (streams.dashAudios && streams.dashAudios.length > 0) ? streams.dashAudios[0].baseUrl : ""
            };
        }
        if (streams.hdUrl) return { videoUrl: streams.hdUrl, audioUrl: "" };
        if (streams.sdUrl) return { videoUrl: streams.sdUrl, audioUrl: "" };
        return null;
    }
    if (mode === "sd") {
        if (streams.sdUrl) return { videoUrl: streams.sdUrl, audioUrl: "" };
        if (streams.hdUrl) return { videoUrl: streams.hdUrl, audioUrl: "" };
        if (streams.dashVideos && streams.dashVideos.length > 0) {
            var lastIdx = streams.dashVideos.length - 1;
            return {
                videoUrl: streams.dashVideos[lastIdx].baseUrl,
                audioUrl: (streams.dashAudios && streams.dashAudios.length > 0) ? streams.dashAudios[0].baseUrl : ""
            };
        }
        return null;
    }
    // auto_hd default: progressive HD -> progressive SD -> DASH best
    if (streams.hdUrl) return { videoUrl: streams.hdUrl, audioUrl: "" };
    if (streams.sdUrl) return { videoUrl: streams.sdUrl, audioUrl: "" };
    if (streams.dashVideos && streams.dashVideos.length > 0) {
        return {
            videoUrl: streams.dashVideos[0].baseUrl,
            audioUrl: (streams.dashAudios && streams.dashAudios.length > 0) ? streams.dashAudios[0].baseUrl : ""
        };
    }
    return null;
}

function buildBridgeResponse(bJson) {
    var hdrs = bJson.headers || buildStreamHeaders();
    var res = {
        type: "native",
        data: bJson.videoUrl,
        host: originOf(bJson.videoUrl),
        mimeType: bJson.mimeType || "video/mp4",
        headers: hdrs,
        timeSkip: []
    };
    if (bJson.audioUrl) {
        res.audios = [{
            title: "Audio gốc",
            label: "Audio gốc",
            language: "und",
            type: bJson.audioMimeType || "audio/mp4",
            data: bJson.audioUrl,
            headers: hdrs
        }];
    }
    if (bJson.subtitles && bJson.subtitles.length) {
        res.subtitles = bJson.subtitles;
    }
    return Response.success(res);
}

function execute(rawData) {
    var mode = "auto_hd";
    var inputUrl = "";
    try {
        var parsed = JSON.parse(String(rawData || "{}"));
        if (parsed && parsed.url) {
            inputUrl = normalizeFbUrl(parsed.url);
            if (parsed.mode) mode = String(parsed.mode);
        }
    } catch (e) {
        inputUrl = normalizeFbUrl(rawData);
    }

    if (!inputUrl) return Response.error("Không có URL video Facebook để giải mã.");

    if (mode === "webview") {
        return Response.success({
            type: "webview",
            data: inputUrl,
            host: BASE_URL
        });
    }

    if (mode === "bridge") {
        var directBridge = fetchViaBridge(inputUrl, "auto_hd");
        if (directBridge) return buildBridgeResponse(directBridge);
        return Response.error("Không kết nối được Local yt-dlp Bridge hoặc Bridge không giải được URL.");
    }

    // Tier 1: Canonical / redirect resolution (reuses downloaded HTML).
    var info = resolveCanonicalFbUrl(inputUrl);
    if (info.gate === "checkpoint") {
        return Response.error("Facebook đang yêu cầu xác minh (checkpoint). Vui lòng kiểm tra tài khoản trên trình duyệt.");
    }
    var canonicalUrl = info.finalUrl || inputUrl;
    var vid = info.videoId || extractFbVideoId(canonicalUrl);
    var html = info.html || "";

    // Tier 2: SSR ScheduledServerJS / JSON extraction.
    var streams = extractStreamsFromHtml(html, vid);
    var picked = selectBestFromStreams(streams, mode);
    if (picked) {
        return buildNativeMp4Response(picked.videoUrl, picked.audioUrl);
    }

    // Tier 2b: Try watch URL and public embed plugin endpoint if post/reel lacked inline payload.
    var altUrls = [];
    if (vid && canonicalUrl.indexOf("/watch/?v=" + vid) === -1) {
        altUrls.push(BASE_URL + "/watch/?v=" + vid);
    }
    altUrls.push(BASE_URL + "/plugins/video.php?href=" + encodeURIComponent(canonicalUrl) + "&show_text=0");

    var i = 0;
    for (i = 0; i < altUrls.length; i++) {
        var altRes = fetch(altUrls[i], { headers: buildFbHeaders(false), timeout: 12000 });
        if (!altRes || !altRes.ok) continue;
        var altHtml = altRes.text() || "";
        if (!altHtml) continue;
        if (!html || html.length < 5000) html = altHtml;
        var altStreams = extractStreamsFromHtml(altHtml, vid);
        picked = selectBestFromStreams(altStreams, mode);
        if (picked) {
            return buildNativeMp4Response(picked.videoUrl, picked.audioUrl);
        }
    }

    // Tier 3: GraphQL /api/graphql/ fallback using extracted lsd / fb_dtsg.
    if (vid) {
        var tokens = extractFbTokens(html);
        if (tokens && tokens.lsd) {
            var gqlStreams = fetchVideoViaGraphQL(vid, tokens);
            picked = selectBestFromStreams(gqlStreams, mode);
            if (picked) {
                return buildNativeMp4Response(picked.videoUrl, picked.audioUrl);
            }
        }
    }

    // Tier 4: Headless WebView Engine fallback.
    if (isWebviewFallbackEnabled()) {
        var probed = probeMediaViaWebView(canonicalUrl);
        if (probed) {
            if (probed.html) {
                var wvStreams = extractStreamsFromHtml(probed.html, vid);
                picked = selectBestFromStreams(wvStreams, mode);
                if (picked) {
                    return buildNativeMp4Response(picked.videoUrl, picked.audioUrl);
                }
            }
            if (probed.hdUrl) {
                return buildNativeMp4Response(probed.hdUrl, "");
            }
        }
    }

    // Tier 5: Optional local yt-dlp Bridge fallback.
    if (getBridgeUrl()) {
        var bridgeHit = fetchViaBridge(canonicalUrl, mode);
        if (bridgeHit) return buildBridgeResponse(bridgeHit);
    }

    // Tier 6: Final fallback to embedded WebView playback.
    return Response.success({
        type: "webview",
        data: canonicalUrl,
        host: BASE_URL
    });
}
