// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/chap.js
// Tra danh sach server/chat luong nhe — khong giai URL fbcdn som de tranh het han oe/oh (Rhino ES5).
load('config.js');
load('helper.js');

function execute(episodeUrl) {
    var url = normalizeFbUrl(episodeUrl);
    if (!url) return Response.error("URL tập video Facebook không hợp lệ.");

    var pref = getPreferredQuality();
    var sAutoHd = {
        title: "Tự động (HD ưu tiên)",
        data: JSON.stringify({ mode: "auto_hd", url: url })
    };
    var sDash = {
        title: "DASH Chất lượng cao (1080p+)",
        data: JSON.stringify({ mode: "dash_best", url: url })
    };
    var sSd = {
        title: "SD (Nhanh / Tiết kiệm)",
        data: JSON.stringify({ mode: "sd", url: url })
    };
    var sWeb = {
        title: "WebView Facebook (Dự phòng)",
        data: JSON.stringify({ mode: "webview", url: url })
    };

    var servers = [];
    if (pref === "dash_best") {
        servers = [sDash, sAutoHd, sSd];
    } else if (pref === "sd") {
        servers = [sSd, sAutoHd, sDash];
    } else {
        servers = [sAutoHd, sDash, sSd];
    }

    if (getBridgeUrl()) {
        servers.push({
            title: "Local Bridge (yt-dlp)",
            data: JSON.stringify({ mode: "bridge", url: url })
        });
    }
    servers.push(sWeb);

    return Response.success(servers);
}
