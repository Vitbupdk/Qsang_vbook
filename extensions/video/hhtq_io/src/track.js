// track.js (video: buoc 2 cua chap -> track) — giai data server thanh luong phat:
//   1. Link .m3u8/.mp4 truc tiep -> native.
//   2. Payload player.php -> lay stream truc tiep hoac giai embed -> native
//      (qua fetch HTML hoac Engine.newBrowser), neu khong giai duoc thi fallback
//      PhimAPI native -> cuoi cung webview iframe embed (KHONG dung type auto).
//   3. Webview Trang Nguon -> webview mo trang xem phim.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function nativeTrack(streamUrl, referer) {
    var ref = referer || (siteOrigin() + "/");
    var hostLower = originOf(streamUrl).toLowerCase();
    if (!referer && (hostLower.indexOf("kkphim") !== -1 || hostLower.indexOf("phim1280") !== -1 || hostLower.indexOf("kvp") !== -1)) {
        ref = "https://phimapi.com/";
    }
    var isMp4 = streamUrl.indexOf(".mp4") !== -1;
    return Response.success({
        type: "native",
        data: streamUrl,
        host: originOf(streamUrl),
        mimeType: isMp4 ? "video/mp4" : "application/x-mpegURL",
        headers: { "Referer": ref },
        timeSkip: []
    });
}

function createPlayerHtml(embedUrl) {
    return "<html><head>" +
        "<meta charset=\"utf-8\">" +
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no\">" +
        "<style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:100%;height:100%;background:#000;overflow:hidden;}#p-wrap{width:100%;height:100%;}</style>" +
        "</head><body>" +
        "<div id=\"p-wrap\"></div>" +
        "<script>" +
        "var ifr=document.createElement(\"iframe\");" +
        "ifr.src=" + JSON.stringify(embedUrl) + ";" +
        "ifr.setAttribute(\"allowfullscreen\",\"true\");" +
        "ifr.setAttribute(\"webkitallowfullscreen\",\"true\");" +
        "ifr.setAttribute(\"mozallowfullscreen\",\"true\");" +
        "ifr.setAttribute(\"allow\",\"autoplay; fullscreen; encrypted-media\");" +
        "ifr.style.width=\"100%\";" +
        "ifr.style.height=\"100%\";" +
        "ifr.style.border=\"none\";" +
        "document.getElementById(\"p-wrap\").appendChild(ifr);" +
        "</script>" +
        "</body></html>";
}

function embedWebviewTrack(embedUrl) {
    return Response.success({
        type: "webview",
        data: createPlayerHtml(embedUrl),
        host: siteOrigin() + "/",
        headers: { "Referer": siteOrigin() + "/" },
        timeSkip: []
    });
}

function webviewTrack(watchUrl) {
    return Response.success({
        type: "webview",
        data: watchUrl || (siteOrigin() + "/"),
        host: siteOrigin(),
        headers: { "Referer": siteOrigin() + "/" },
        timeSkip: []
    });
}

function resolveEmbedViaBrowser(embedUrl) {
    if (typeof Engine === "undefined" || !Engine || typeof Engine.newBrowser !== "function") {
        return "";
    }
    var browser = null;
    try {
        browser = Engine.newBrowser();
        browser.launch(embedUrl, 12000);
        try { browser.waitUrl([".*\\.m3u8.*", ".*\\.mp4.*"], 8000); } catch (e0) {
        }
        var urls = browser.urls();
        if (urls) {
            var len = typeof urls.length === "number" ? urls.length : (typeof urls.size === "function" ? urls.size() : 0);
            var i = 0;
            for (i = 0; i < len; i++) {
                var u = typeof urls.get === "function" ? String(urls.get(i)) : String(urls[i]);
                var found = streamFromText(u);
                if (found) return found;
            }
        }
    } catch (e1) {
    } finally {
        try { if (browser && browser.close) browser.close(); } catch (e2) {
        }
    }
    return "";
}

function resolveEmbedUrl(embedUrl) {
    var r = null;
    try {
        r = pacedFetch(embedUrl, {
            referer: siteOrigin() + "/",
            minDelayMs: 200,
            maxDelayMs: 500,
            maxRetries: 0,
            timeout: 12000
        });
    } catch (e0) {
        r = null;
    }
    if (r && r.ok && r.res) {
        var html = "";
        try { html = String(r.res.text() || ""); } catch (e1) { html = ""; }
        var direct = streamFromText(html);
        if (direct) return direct;
    }
    return resolveEmbedViaBrowser(embedUrl);
}

function execute(input) {
    input = String(input === undefined || input === null ? "" : input).trim();
    if (!input) return Response.error("Không có dữ liệu server để phát.");

    if (/\.(m3u8|mp4)(\?|$)/i.test(input)) {
        return nativeTrack(input, "");
    }

    var payload = null;
    if (input.indexOf("{") === 0) {
        try { payload = JSON.parse(input); } catch (e0) { payload = null; }
    }

    if (payload && payload.type === "web" && payload.url) {
        return webviewTrack(normalizeUrl(payload.url));
    }

    if (payload && payload.type === "player") {
        var watchUrl = payload.url ? normalizeUrl(payload.url) : (siteOrigin() + "/");
        var cfg = {
            postId: payload.postId || "",
            episodeSlug: payload.episodeSlug || "",
            server: payload.serverId || "1",
            nonce: payload.nonce || ""
        };
        if (!cfg.postId || !cfg.episodeSlug || !cfg.nonce) {
            var doc = fetchDoc(watchUrl);
            if (doc) cfg = halimCfg(doc);
        }
        var sources = fetchPlayerSources(cfg, payload.serverId || cfg.server, watchUrl);
        var parsed = parseSources(sources);
        if (parsed.stream) return nativeTrack(parsed.stream, watchUrl);
        if (parsed.embed) {
            var emStream = resolveEmbedUrl(parsed.embed);
            if (emStream) return nativeTrack(emStream, parsed.embed);
            return embedWebviewTrack(parsed.embed);
        }
        var phimFb = resolvePhimApiTracks(payload.slug || slugFromUrl(watchUrl), payload.epNum || episodeNumber(watchUrl));
        if (phimFb.length > 0) return nativeTrack(phimFb[0].data, "https://phimapi.com/");
        return webviewTrack(watchUrl);
    }

    var fallbackWatch = normalizeUrl(input);
    var doc2 = fetchDoc(fallbackWatch);
    if (doc2) {
        var cfg2 = halimCfg(doc2);
        var p2 = parseSources(fetchPlayerSources(cfg2, cfg2.server, fallbackWatch));
        if (p2.stream) return nativeTrack(p2.stream, fallbackWatch);
        if (p2.embed) {
            var s2 = resolveEmbedUrl(p2.embed);
            if (s2) return nativeTrack(s2, p2.embed);
            return embedWebviewTrack(p2.embed);
        }
    }
    var phimFb2 = resolvePhimApiTracks(slugFromUrl(fallbackWatch), episodeNumber(fallbackWatch));
    if (phimFb2.length > 0) return nativeTrack(phimFb2[0].data, "https://phimapi.com/");
    return webviewTrack(fallbackWatch);
}
