load('config.js');
function execute(url) {
    try {
        var roomId = liveId(url);
        if (roomId) {
            var room = liveRoom(roomId);
            var card = liveCards([room])[0];
            return Response.success({
                name: card.name, cover: card.cover, author: "哔哩哔哩直播",
                detail: card.tag + " · " + card.description, description: room.description || card.name,
                url: card.link, type: "video", format: "stream", ongoing: true,
                comments: [{ title: "最近弹幕", input: JSON.stringify({ room: String(room.room_id) }), script: "comments.js" }]
            });
        }
        var mid = channelId(url);
        if (mid) {
            var channel = channelInfo(mid);
            return Response.success({
                name: channel.name, author: "UP主", cover: channel.cover,
                description: channel.intro || channel.description, detail: channel.description,
                url: channel.link, type: "video", format: "series", ongoing: true,
                genres: [{ title: "全部视频", input: channel.link, script: "browse.js" }]
            });
        }
        var normalized = normalizeUrl(url);
        if (normalized.indexOf("/video/") >= 0) {
            var video = getVideo(normalized);
            return Response.success({
                name: video.title, cover: absoluteUrl(video.pic),
                author: video.owner && video.owner.name || "Bilibili", description: video.desc || "",
                detail: "分集数：" + (video.pages || []).length, host: BASE_URL,
                url: normalized, type: "video", format: "series", ongoing: false,
                genres: video.owner && video.owner.mid ? [{
                    title: video.owner.name + "的视频",
                    input: "https://space.bilibili.com/" + video.owner.mid, script: "browse.js"
                }] : [],
                comments: [
                    { title: "热门评论", input: JSON.stringify({ aid: String(video.aid), sort: 2 }), script: "comments.js" },
                    { title: "最新评论", input: JSON.stringify({ aid: String(video.aid), sort: 0 }), script: "comments.js" }
                ]
            });
        }
        var season = getSeason(normalized);
        var info = [];
        if (season.publish) info.push("播出时间：" + (season.publish.pub_time_show || season.publish.pub_time || ""));
        if (season.rating) info.push("评分：" + season.rating.score);
        if (season.styles) info.push(season.styles.join(" · "));
        if (season.actors) info.push(String(season.actors).replace(/\n/g, "<br>"));
        var comments = [];
        var episode;
        try { episode = getEpisode(normalized, season); } catch (ignored) {}
        if (episode && episode.aid) {
            comments = [
                { title: "热门评论", input: JSON.stringify({ aid: String(episode.aid), sort: 2 }), script: "comments.js" },
                { title: "最新评论", input: JSON.stringify({ aid: String(episode.aid), sort: 0 }), script: "comments.js" }
            ];
        }
        return Response.success({
            name: season.title, cover: absoluteUrl(season.cover),
            author: season.staff || "Bilibili", description: season.evaluate || "",
            detail: info.join("<br>"), host: BASE_URL,
            url: BASE_URL + "/bangumi/play/ss" + season.season_id,
            type: "video", format: "series",
            ongoing: !!(season.publish && !season.publish.is_finish),
            comments: comments
        });
    } catch (e) { return errorResponse(e); }
}
