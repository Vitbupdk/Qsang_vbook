// track.js (video: buoc 2 cua chap -> track) — giai payload tuyen phat
// cua Gimy (aigm.tv) thanh doi tuong phat:
//   1. Neu data la link .m3u8/.mp4 truc tiep -> native.
//   2. Neu data la trang xem / trang player nhung (iframe): tai trang do
//      (kem Referer la trang xem), quet HTML tim .m3u8/.mp4 truc tiep
//      hoac trong JSON player (khoa url/file/source) -> native.
//   3. Khong giai duoc stream truc tiep -> tra type "auto" voi chinh
//      trang xem de app tu bat stream khi phat (uu tien auto truoc
//      webview theo hop dong video).
// KHONG BAO GIO tra link gia. Neu ca auto cung khong phat duoc tren may
// that thi vong sau them duong webview mo trang xem.
// Nap: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function nativeTrack(streamUrl, referer) {
    var ref = referer || (BASE_URL + "/");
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

function autoTrack(watchUrl) {
    return Response.success({
        type: "auto",
        data: watchUrl || (BASE_URL + "/"),
        host: siteOrigin(),
        headers: { "Referer": BASE_URL + "/" },
        timeSkip: []
    });
}

// Tim URL stream (.m3u8 uu tien, roi .mp4) trong HTML/JS cua mot trang.
// Tra URL tuyet doi hoac "".
function findStreamInHtml(html, pageUrl) {
    var h = String(html || "");
    if (!h) return "";
    var m = h.match(/https?:\/\/[^\s"'<>\\]+\.m3u8(?:[?#][^\s"'<>\\]*)?/i);
    if (m) return m[0];
    m = h.match(/"url"\s*:\s*"(https?:[^"]+\.m3u8[^"]*)"/i);
    if (m) return m[1];
    m = h.match(/file\s*:\s*"(https?:[^"]+\.(m3u8|mp4)[^"]*)"/i);
    if (m) return m[1];
    m = h.match(/source\s*:\s*"(https?:[^"]+\.(m3u8|mp4)[^"]*)"/i);
    if (m) return m[1];
    m = h.match(/"(\/[^"']+\.m3u8[^"']*)"/i);
    if (m) return absUrl(m[1]);
    m = h.match(/https?:\/\/[^\s"'<>\\]+\.mp4(?:[?#][^\s"'<>\\]*)?/i);
    if (m) return m[0];
    m = h.match(/"url"\s*:\s*"(https?:[^"]+\.mp4[^"]*)"/i);
    if (m) return m[1];
    m = h.match(/"(\/[^"']+\.mp4[^"']*)"/i);
    if (m) return absUrl(m[1]);
    return "";
}

// Tai mot trang (co the la trang player nhung) roi quet stream trong do.
function streamFromPage(pageUrl, referer) {
    rateLimitDelay(siteOrigin(), 400, 1000);
    var res = fetchPage(pageUrl, { referer: referer });
    if (!res) return "";
    var html = "";
    try {
        if (res.browser) {
            var d = res.doc;
            html = d ? String(d.html() || "") : "";
        } else {
            html = String(res.text() || "");
        }
    } catch (e) {
        return "";
    }
    if (isChallengeText(html)) return "";
    return findStreamInHtml(html, pageUrl);
}

function execute(input) {
    input = String(input === undefined || input === null ? "" : input).trim();
    if (!input) return Response.error("Không có dữ liệu tuyến phát để phát.");

    var kind = "";
    var src = input;
    var watch = "";
    if (input.charAt(0) === "{") {
        var obj = null;
        try { obj = JSON.parse(input); } catch (e) { obj = null; }
        if (obj) {
            kind = String(obj.kind || "");
            src = String(obj.src || "");
            watch = String(obj.watch || "");
        }
    }
    if (!src) return Response.error("Không có dữ liệu tuyến phát để phát.");
    if (!watch) watch = src;

    // 1. Link stream truc tiep.
    if (/\.m3u8($|\?)/i.test(src) || /\.mp4($|\?)/i.test(src)) {
        return nativeTrack(src, watch);
    }

    // 2. Trang xem / trang player nhung: tai roi quet stream.
    if (/^https?:\/\//i.test(src)) {
        var stream = streamFromPage(src, watch);
        if (stream) return nativeTrack(stream, watch);
        // Neu src la trang player nhung ma quet khong ra, thu them trang
        // xem goc (player co the nam trong iframe cua trang xem).
        if (src !== watch && watch.indexOf("/play/") !== -1) {
            var stream2 = streamFromPage(watch, watch);
            if (stream2) return nativeTrack(stream2, watch);
        }
    }

    // 3. Khong giai duoc: de app tu bat stream tren trang xem.
    return autoTrack(watch);
}
