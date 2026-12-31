load('shared.js');
load('crypto.js');
load('translate.js');
load('subtitle.js');
function execute(data) {
    var browser = null;
    try {
        var payload = JSON.parse(data);
        var id = dyId(payload.url);
        browser = dyBrowser(dyUrl(payload.url));
        var item = dyItem(browser, id);
        var variants = dyVariants(item.video);
        var selected = null;
        var key = payload.resolution == null ? "height" : "resolution";
        for (var i = 0; i < variants.length; i++) {
            if (variants[i][key] === String(payload[key])) { selected = variants[i]; break; }
        }
        if (!selected) return Response.error("Chất lượng này không còn khả dụng. Mở lại danh sách nguồn phát.");
        var stream = dyStream(selected);
        var provider = dyProvider();
        // Optional overlays must not hold a playable MP4 behind an unbounded job.
        var deadline = Date.now() + 30000;
        var bullets = [];
        if (typeof SHOW_DANMAKU === "undefined" || SHOW_DANMAKU === "true") {
            try { bullets = dyDanmaku(browser, item, Math.min(deadline, Date.now() + 15000)); }
            catch (e) { Log.log("Douyin: không tải được đạn mạc: " + String(e)); }
        }
        var danmaku = [];
        var translatedBullets = dyLocalDanmaku(bullets, deadline);
        if (translatedBullets.length) danmaku.push({ data: JSON.stringify(translatedBullets), type: "json", label: "Tiếng Việt · vBook VietPhrase" });
        if (bullets.length) danmaku.push({ data: JSON.stringify(bullets), type: "json", label: "Douyin · Gốc" });
        var subtitles = [];
        try { subtitles = dySubtitles(browser, item, provider, deadline); }
        catch (e) { Log.log("Douyin: không tải được phụ đề rời: " + String(e)); }
        return Response.success({
            type: "native", data: stream, host: DY_BASE, mimeType: "video/mp4",
            headers: { "Referer": DY_BASE + "/", "User-Agent": UserAgent.chrome() },
            label: dyTrackLabel(selected), timeSkip: [],
            subtitles: subtitles,
            danmaku: danmaku
        });
    } catch (e) { return Response.error(String(e)); }
    finally { if (browser) browser.close(); }
}
