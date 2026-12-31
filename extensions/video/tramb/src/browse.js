load('config.js');
function execute(input, page) {
    try {
        var mid = channelId(input);
        if (mid) {
            if (page && !/^\d+$/.test(page)) return Response.error("Mốc video không hợp lệ.");
            var channel = channelVideos(mid, page);
            var uploads = channel.media_list || [];
            var last = uploads[uploads.length - 1];
            // has_more sometimes stays true at the end. Hidden videos leave gaps in index.
            var next = "";
            if (channel.has_more && last && last.id && String(last.id) !== page) {
                if (!channel.total_count || Number(last.index) + 1 < Number(channel.total_count)) next = String(last.id);
            }
            return Response.success(videoCards(uploads), next);
        }
        var number = Math.max(1, parseInt(page, 10) || 1);
        if (input === "popular") {
            var popular = requestJson("/x/web-interface/popular?pn=" + number + "&ps=20");
            var items = videoCards(popular.list || []);
            return Response.success(items, popular.no_more || !items.length ? "" : String(number + 1));
        }
        var match = /^(rank|series|seriesRank):(\d+)$/.exec(input);
        if (match && match[1] === "series") {
            var data = requestJson("/pgc/season/index/result?season_type=" + match[2] + "&type=1&page=" + number + "&pagesize=20");
            return Response.success(cards(data.list || []), data.has_next ? String(number + 1) : "");
        }
        // Rankings and the curated list return the entire list on every request.
        if (number > 1) return Response.success([], "");
        if (match && match[1] === "seriesRank") {
            var ranking = requestJson("/pgc/season/rank/list?season_type=" + match[2]);
            return Response.success(cards(ranking.list || []), "");
        }
        if (input === "precious" || match && match[1] === "rank") {
            var path = input === "precious" ? "/x/web-interface/popular/precious?page=1&page_size=20"
                : "/x/web-interface/ranking/v2?rid=" + match[2] + "&type=all";
            return Response.success(videoCards(requestJson(path).list || []), "");
        }
        return Response.error("Danh mục Bilibili không hợp lệ.");
    } catch (e) { return errorResponse(e); }
}
