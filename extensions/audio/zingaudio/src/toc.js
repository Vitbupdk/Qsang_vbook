// toc.js — danh sach tap audio tu trang ?act=ngheaudio&type=tkt (clean-room MIT).
// Tap VIP duoc danh dau khoa ro rang, khong vuot paywall.
load("config.js");
load("rate-limit.js");

function execute(url) {
    var baseStory = stripFragment(normalizeUrl(url));
    if (!baseStory) return Response.error("URL mục lục không hợp lệ.");

    var listenUrl = zingListenUrl(baseStory);
    var out = pacedFetch(listenUrl, { timeout: 25000 });
    if (!out.ok || !out.res) {
        if (out.status === 405 || out.status === 429) {
            return Response.error(rateLimitErrorMessage(out.status, listenUrl));
        }
        return Response.error("Không tải được danh sách tập audio (HTTP " + out.status + ").");
    }

    var html = out.res.text();
    var cfg = parseZingAudioConfig(html);
    var chapters = [];

    if (cfg.totalParts > 0) {
        for (var i = 1; i <= cfg.totalParts; i++) {
            var locked = isPartLocked(cfg, i);
            chapters.push({
                name: "Tập " + i + (locked ? " [VIP]" : ""),
                url: baseStory + "#part=" + i,
                host: BASE_URL,
                pay: locked
            });
        }
        return Response.success(chapters);
    }

    var inlineMp3 = extractInlineMp3List(html);
    if (inlineMp3.length > 0) {
        for (var j = 0; j < inlineMp3.length; j++) {
            chapters.push({
                name: "Tập " + (j + 1),
                url: inlineMp3[j],
                host: BASE_URL
            });
        }
        return Response.success(chapters);
    }

    return Response.error("Không tìm thấy tập audio nào trên trang này (cần kiểm tra lại cấu trúc zingaudio.org).");
}
