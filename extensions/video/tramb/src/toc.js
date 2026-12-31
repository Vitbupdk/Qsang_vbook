load('config.js');
function execute(url) {
    try {
        var roomId = liveId(url);
        if (roomId) {
            var card = liveCards([liveRoom(roomId)])[0];
            return Response.success([{ name: card.tag + " · " + card.name, url: card.link }]);
        }
        var mid = channelId(url);
        if (mid) {
            var recent = [];
            (channelVideos(mid).media_list || []).forEach(function (video) {
                if (!/^BV[0-9A-Za-z]{10}$/.test(video.bv_id)) return;
                var pages = video.pages || [];
                pages.forEach(function (part) {
                    recent.push({
                        name: video.title + (pages.length > 1 ? " · P" + part.page : ""),
                        url: BASE_URL + "/video/" + video.bv_id + "/?p=" + part.page
                    });
                });
            });
            return recent.length ? Response.success(recent) : Response.error("Kênh chưa có video công khai.");
        }
        var normalized = normalizeUrl(url);
        if (normalized.indexOf("/video/") >= 0) {
            var video = getVideo(normalized);
            var parts = (video.pages || []).map(function (part) {
                return { name: "P" + part.page + " · " + (part.part || video.title), url: normalized.split("?")[0] + "?p=" + part.page, host: BASE_URL };
            });
            return parts.length ? Response.success(parts) : Response.error("Video chưa có phần để phát.");
        }
        var season = getSeason(normalized);
        var groups = [{ title: "正片", episodes: season.episodes || [] }].concat(season.section || []);
        var result = [], seen = {};
        for (var i = 0; i < groups.length; i++) {
            var episodes = groups[i].episodes || [];
            if (episodes.length && i > 0) result.push({ name: groups[i].title || "附加视频", type: "section" });
            for (var j = 0; j < episodes.length; j++) {
                var ep = episodes[j];
                if (!ep.id || seen[ep.id]) continue;
                seen[ep.id] = true;
                result.push({
                    name: (ep.title || "正片") + (ep.long_title ? " · " + ep.long_title : "") + (ep.badge ? " [" + ep.badge + "]" : ""),
                    url: BASE_URL + "/bangumi/play/ep" + ep.id, host: BASE_URL
                });
            }
        }
        return result.length ? Response.success(result) : Response.error("Phim chưa có tập phát hành.");
    } catch (e) { return errorResponse(e); }
}
