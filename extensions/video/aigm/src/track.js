// track.js — giai du lieu server (tu chap.js) thanh stream phat duoc.
// Ho tro native (.m3u8/.mp4) va webview (khong bao gio tra type "auto").
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function nativeRes(streamUrl, referer) {
    var isMp4 = /\.mp4(\?|#|&|$)/i.test(streamUrl);
    return Response.success({
        type: "native",
        data: streamUrl,
        host: pOrigin(streamUrl),
        mimeType: isMp4 ? "video/mp4" : "application/x-mpegURL",
        headers: { "Referer": referer || (BASE_URL + "/") },
        timeSkip: []
    });
}

function webviewRes(pageUrl, referer) {
    return Response.success({
        type: "webview",
        data: pageUrl,
        host: pOrigin(pageUrl),
        headers: { "Referer": referer || (BASE_URL + "/") },
        timeSkip: []
    });
}

function embedHtml(embedUrl) {
    var safeSrc = JSON.stringify(embedUrl).replace(/</g, "\\u003c");
    return "<html><head>" +
        "<meta charset=\"utf-8\">" +
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no\">" +
        "<style>*{margin:0;padding:0;box-sizing:border-box;}html,body{width:100%;height:100%;background:#000;overflow:hidden;}</style>" +
        "</head><body>" +
        "<div id=\"pw\" style=\"width:100%;height:100%;\"></div>" +
        "<script>" +
        "var f=document.createElement(\"iframe\");" +
        "f.src=" + safeSrc + ";" +
        "f.setAttribute(\"allowfullscreen\",\"true\");" +
        "f.setAttribute(\"allow\",\"autoplay; fullscreen; encrypted-media\");" +
        "f.style.cssText=\"width:100%;height:100%;border:none;\";" +
        "document.getElementById(\"pw\").appendChild(f);" +
        "</script></body></html>";
}

function resolveEmbed(embedUrl, refUrl) {
    var emb = pNorm(embedUrl, refUrl);
    if (!emb) return Response.error("URL embed không hợp lệ.");
    if (pIsStream(emb)) return nativeRes(emb, refUrl || (BASE_URL + "/"));
    var r = pFetch(emb, refUrl || (BASE_URL + "/"));
    if (r.ok) {
        var media = pExtractMedia(r.text, emb);
        if (media.streams.length > 0) return nativeRes(media.streams[0], emb);
    }
    var hostUrl = refUrl || (BASE_URL + "/");
    return Response.success({
        type: "webview",
        data: embedHtml(emb),
        host: hostUrl,
        headers: { "Referer": hostUrl },
        timeSkip: []
    });
}

function execute(input) {
    var raw = pTrim(input);
    if (!raw) return Response.error("Không có dữ liệu server để phát.");
    if (pIsStream(raw)) return nativeRes(raw, BASE_URL + "/");

    var p = null;
    if (raw.charAt(0) === "{") {
        try { p = JSON.parse(raw); } catch (e) { p = null; }
    }

    if (p && p.t === "native" && p.s) {
        var sUrl = pNorm(p.s, p.u || "");
        if (pIsStream(sUrl)) return nativeRes(sUrl, p.u ? pNorm(p.u, "") : (BASE_URL + "/"));
    }
    if (p && p.t === "embed" && p.e) {
        return resolveEmbed(p.e, p.u ? pNorm(p.u, "") : (BASE_URL + "/"));
    }
    if (p && p.t === "web" && p.u) {
        var wUrl = pNorm(p.u, "");
        if (wUrl) return webviewRes(wUrl, BASE_URL + "/");
    }
    if (p && p.t === "line" && p.u) {
        var lUrl = pNorm(p.u, "");
        if (!lUrl) return Response.error("URL server không hợp lệ.");
        var lr = pFetch(lUrl, p.r ? pNorm(p.r, "") : (BASE_URL + "/"));
        if (!lr.ok) return Response.error(lr.error);
        var lm = pExtractMedia(lr.text, lUrl);
        if (lm.streams.length > 0) return nativeRes(lm.streams[0], lUrl);
        if (lm.embeds.length > 0) return resolveEmbed(lm.embeds[0], lUrl);
        return webviewRes(lUrl, BASE_URL + "/");
    }

    if (!(p && p.u) && !/^(\/|https?:\/\/)/i.test(raw)) {
        return Response.error("Không giải được link phát từ dữ liệu server.");
    }
    var directPage = pNorm(p && p.u ? p.u : raw, "");
    if (!directPage) return Response.error("Không giải được link phát từ dữ liệu server.");
    var dr = pFetch(directPage, BASE_URL + "/");
    if (dr.ok) {
        var dm = pExtractMedia(dr.text, directPage);
        if (dm.streams.length > 0) return nativeRes(dm.streams[0], directPage);
        if (dm.embeds.length > 0) return resolveEmbed(dm.embeds[0], directPage);
    }
    return webviewRes(directPage, BASE_URL + "/");
}
