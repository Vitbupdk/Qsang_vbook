load('config.js');
load('live_play.js');
function execute(url) {
    try {
        var roomId = liveId(url);
        if (roomId) {
            requireLogin();
            return Response.success(liveTracks(roomId));
        }
        url = normalizeUrl(url);
        requireLogin();
        var ep = getEpisode(url);
        function source(mode) {
            return { ep: ep.id, bvid: ep.bvid, aid: ep.aid, cid: ep.cid, mode: mode };
        }
        var result = [
            { title: "Bilibili · DASH chất lượng cao · Phân đoạn", data: JSON.stringify(source("dash-segmented")) },
            { title: "Bilibili · DASH chất lượng cao · Xoay CDN", data: JSON.stringify(source("dash-rotate")) },
            { title: "Bilibili · MP4 tương thích (360p)", data: JSON.stringify(source("mp4")) },
            { title: "Bilibili · DASH chất lượng cao · Phân đoạn · CDN dự phòng", data: JSON.stringify(source("dash-segmented-backup")) },
            { title: "Bilibili · DASH chất lượng cao", data: JSON.stringify(source("dash-high")) },
            { title: "Bilibili · DASH chất lượng cao · Phân đoạn · H.265", data: JSON.stringify(source("dash-segmented-hevc")) },
            { title: "Bilibili · DASH H.264 · Luồng trực tiếp", data: JSON.stringify(source("dash")) },
            { title: "Bilibili · DASH chất lượng cao · CDN dự phòng", data: JSON.stringify(source("dash-backup")) }
        ];
        var vietPhraseDanmaku = source("dash-segmented");
        vietPhraseDanmaku.danmakuProvider = "vp";
        result.push({ title: "Danmaku · QT VietPhrase · DASH phân đoạn", data: JSON.stringify(vietPhraseDanmaku) });
        // Show the reason before opening the player, which may replace track errors.
        if (ep.id) {
            var restriction = "";
            try { restriction = playbackRestriction(requestJson("/pgc/player/web/playurl?ep_id=" + ep.id + "&qn=16&fnval=1&fourk=0")); }
            catch (error) { restriction = String(error.message || error); }
            if (restriction) result.splice(4, 0, { title: "Thông báo · " + restriction, data: JSON.stringify(source("mp4")) });
        }
        var subtitles = [];
        try { subtitles = subtitleList(ep); }
        catch (error) {
            var retry = source("mp4");
            retry.subtitle = "auto";
            result.push({ title: "Phụ đề · Không tải được danh sách, chọn để thử lại", data: JSON.stringify(retry) });
        }
        var translationSource = null, translationScore = -1;
        var vietPhraseSource = vietPhraseSubtitle(subtitles);
        for (var s = 0; s < subtitles.length; s++) {
            var candidate = subtitles[s];
            if (!candidate.subtitle_url || /^(?:ai-)?vi(?:-|$)/i.test(candidate.lan || "")) continue;
            var score = subtitleRank(candidate);
            if (score > translationScore) { translationSource = candidate; translationScore = score; }
        }
        for (var i = 0; i < subtitles.length; i++) {
            var subtitle = subtitles[i];
            if (!subtitle.subtitle_url) continue;
            var id = String(subtitle.lan || subtitle.id_str || subtitle.id);
            var label = (subtitle.lan_doc || subtitle.lan) + (/^ai-/.test(subtitle.lan || "") ? " (tự động)" : "");
            if (subtitle === vietPhraseSource) {
                var translated = source("dash-segmented");
                translated.translate = id;
                translated.translateProvider = "vp";
                result.push({ title: "Phụ đề · QT VietPhrase · DASH phân đoạn", data: JSON.stringify(translated) });
            }
            ["mp4", "dash"].forEach(function (mode) {
                var data = source(mode);
                data.subtitle = id;
                result.push({ title: "Phụ đề gốc · " + label + " · " + mode.toUpperCase(), data: JSON.stringify(data) });
                if (subtitle === translationSource) {
                    delete data.subtitle;
                    data.translate = id;
                    result.push({ title: "Google → Việt · " + label + " · " + mode.toUpperCase(), data: JSON.stringify(data) });
                }
                if (subtitle === vietPhraseSource) {
                    delete data.subtitle;
                    data.translate = id;
                    data.translateProvider = "vp";
                    result.push({ title: "VietPhrase → Việt · " + label + " · " + mode.toUpperCase(), data: JSON.stringify(data) });
                }
            });
        }
        return Response.success(result);
    } catch (e) { return errorResponse(e); }
}
