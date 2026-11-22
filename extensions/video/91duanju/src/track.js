// track.js (video: buoc 2 cua chap -> track) — giai data server cua
// 91成人短剧 thanh stream phat duoc.
//   1. Neu input la link .m3u8/.mp4 truc tiep -> native.
//   2. Neu khong: POST /api/videos/<id>/episodes/<n>/playback
//      (Referer = trang phat, Content-Type application/json, body {})
//      lay data.streams.main (.m3u8 truc tiep, HLS AES-128) -> native,
//      kem header x-cdn-auth lay tu data.cdn.authValue.
//      KHONG dung streams.preview (la ban xem truoc). KHONG tra type auto.
// Tai len: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function nativeTrack(streamUrl, referer, authValue) {
    var headers = { "Referer": referer || (BASE_URL + "/") };
    if (authValue) headers["x-cdn-auth"] = authValue;
    return Response.success({
        type: "native",
        data: streamUrl,
        host: originOf(streamUrl),
        mimeType: streamUrl.indexOf(".mp4") !== -1 ? "video/mp4" : "application/x-mpegURL",
        headers: headers,
        timeSkip: []
    });
}

function execute(input) {
    input = String(input === undefined || input === null ? "" : input).trim();
    if (!input) return Response.error("Không có dữ liệu server để phát.");

    if (/\.(m3u8|mp4)(\?|$)/i.test(input)) {
        return nativeTrack(input, "", "");
    }

    var params = null;
    if (input.indexOf("{") === 0) {
        try {
            params = JSON.parse(input);
        } catch (e0) {
            params = null;
        }
    }

    var dramaId = "";
    var ep = 0;
    var playUrl = "";
    if (params) {
        dramaId = String(params.dramaId || "");
        ep = parseInt(params.ep, 10);
        playUrl = String(params.playUrl || "");
    }
    if (!dramaId || !ep || isNaN(ep)) {
        var parsed = parsePlayUrl(input);
        if (parsed) {
            dramaId = parsed.dramaId;
            ep = parsed.ep;
            playUrl = input;
        }
    }
    if (!dramaId || !ep || isNaN(ep)) {
        return Response.error("Không đọc được mã phim/tập để phát.");
    }
    if (!playUrl) playUrl = BASE_URL + "/duanju/" + dramaId + "/";

    var api = BASE_URL + "/api/videos/" + encodeURIComponent(dramaId) +
        "/episodes/" + ep + "/playback";
    var r = null;
    try {
        r = pacedFetch(api, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            referer: playUrl,
            body: "{}",
            timeout: 30000
        });
    } catch (e1) {
        r = null;
    }
    if (!r || !r.ok || !r.res) {
        return Response.error("Không lấy được link phát cho tập này, thử lại sau.");
    }
    var text = "";
    try { text = String(r.res.text() || ""); } catch (e2) { text = ""; }
    if (!text) return Response.error("Không lấy được link phát cho tập này, thử lại sau.");
    var json = null;
    try { json = JSON.parse(text); } catch (e3) { json = null; }
    if (!json || !json.data || !json.data.streams) {
        return Response.error("Không lấy được link phát cho tập này, thử lại sau.");
    }
    var main = String(json.data.streams.main || "");
    if (!main || main.indexOf("http") !== 0) {
        return Response.error("Tập này chưa xem được miễn phí, thử tập khác.");
    }
    var authValue = "";
    if (json.data.cdn && json.data.cdn.authValue) {
        authValue = String(json.data.cdn.authValue);
    }
    return nativeTrack(main, playUrl, authValue);
}
