load('config.js');
function execute(query, page, filters) {
    if (query === "bilibili_guide") {
        return Response.error(
            "Cần cookie đăng nhập Bilibili có SESSDATA.\n"
            + "Nhập cookie tại Cài đặt extension → Cookie Bilibili.\n\n"
            + "Tìm kênh bằng @tên hoặc lọc theo người dùng. Mở kênh rồi chọn danh sách video để xem các trang tiếp theo.\n\n"
            + "Xem livestream ở tab 直播, tìm bằng zb英雄联盟 hoặc dán link phòng live.bilibili.com.\n\n"
            + "Quyền xem phụ thuộc quyền truy cập của tài khoản người dùng. Nội dung yêu cầu VIP hoặc mua riêng chỉ xem được khi tài khoản có quyền tương ứng.\n"
            + "Việc phát video còn phụ thuộc giới hạn khu vực của Bilibili.\n\n"
            + "Không chia sẻ cookie của bạn."
        );
    }
    try {
        var cursor = String(page || "").split(",");
        page = Math.max(1, parseInt(cursor.shift(), 10) || 1);
        query = String(query || "").trim();
        var roomId = liveId(query);
        if (roomId) return Response.success(page === 1 ? liveCards([liveRoom(roomId)]) : [], "");
        var mid = channelId(query);
        if (mid) return Response.success(page === 1 ? [channelInfo(mid)] : [], "");
        if (/^BV[0-9A-Za-z]{10}$/.test(query) || /^(?:https?:\/\/)?(?:www\.)?bilibili\.com\/(?:video\/BV[0-9A-Za-z]{10}|bangumi\/play\/(?:ss|ep)\d+)\/?(?:[?#]\S*)?$/.test(query)) {
            if (page > 1) return Response.success([], "");
            var url = normalizeUrl(query);
            if (url.indexOf("/bangumi/play/") >= 0) {
                var season = getSeason(url);
                return Response.success([{
                    name: season.title, link: url, cover: absoluteUrl(season.cover), host: BASE_URL,
                    description: season.evaluate || season.staff || "Bilibili"
                }], "");
            }
            var video = getVideo(url);
            return Response.success([{
                name: video.title, link: url, cover: absoluteUrl(video.pic), host: BASE_URL,
                description: video.owner && video.owner.name || "Bilibili"
            }], "");
        }
        if (query.indexOf("index:") === 0) {
            var filter = query.substring(6);
            var parts = filter.split("&");
            for (var i = 0; i < parts.length; i++) {
                var pair = parts[i].split("=");
                if (pair.length !== 2) return Response.error("Bộ lọc không hợp lệ");
                var value = decodeURIComponent(pair[1]);
                var valid = /^(order|style_id|area|season_status)$/.test(pair[0]) && /^(?:-1|\d+(?:,\d+)*)$/.test(value);
                if (pair[0] === "release_date") valid = value === "-1" || /^\[(?:\d{4}-01-01 00:00:00)?,\d{4}-01-01 00:00:00\)$/.test(value);
                if (!valid) return Response.error("Bộ lọc không hợp lệ");
                parts[i] = pair[0] + "=" + encodeURIComponent(value);
            }
            filter = parts.join("&");
            var index = listMovies(filter, page);
            return Response.success(cards(index.list || []), index.has_next ? String(page + 1) : "");
        }
        var kind = JSON.parse(filters || "{}").kind || "all";
        if ((kind === "all" || kind === "live") && /^zb.+/i.test(query)) {
            kind = "live";
            query = query.substring(2).replace(/^[:：\s]+/, "");
        }
        var prefix = /^(?:@|(?:up|fj|ys)(?=[:：\s\u3400-\u9fff]))[:：\s]*/i.exec(query);
        if (prefix) {
            var code = prefix[0].slice(0, 2).toLowerCase();
            var target = code === "fj" ? "media_bangumi" : code === "ys" ? "media_ft" : "bili_user";
            if (kind === "all") kind = target;
            if (kind === target) query = query.substring(prefix[0].length).trim();
        }
        if (!query) return Response.success([], "");
        var suffix = "&keyword=" + encodeURIComponent(query) + "&page=" + page;
        var endpoint = "/x/web-interface/search/type?search_type=";
        var result = [], hasNext = false;
        if (kind === "live") {
            var live = requestJson(endpoint + "live" + suffix);
            var matches = live.result || {};
            result = liveCards((matches.live_room || []).concat(matches.live_user || []));
            hasNext = result.length && page < Number(live.numPages);
        }
        if (kind === "bili_user") {
            var users = requestJson(endpoint + kind + suffix);
            (users.result || []).forEach(function (user) {
                if (!user.mid || !user.uname || !Number(user.videos)) return;
                result.push({
                    name: user.uname, link: "https://space.bilibili.com/" + user.mid,
                    cover: absoluteUrl(user.upic), tag: "UP主",
                    description: user.videos + " 个视频 · " + (user.fans || 0) + " 位粉丝"
                });
            });
            hasNext = page < Number(users.numPages);
        }
        if (kind === "all" || kind === "video") {
            var videos = requestJson(endpoint + "video" + suffix);
            result = videoCards(videos.result || []);
            hasNext = page < Number(videos.numPages);
        }
        if (kind === "all" || kind === "media_ft" || kind === "media_bangumi") {
            var movies = requestJson(endpoint + (kind === "all" ? "media_ft" : kind) + suffix);
            result = result.concat(cards(movies.result || [], kind === "all"));
            hasNext = hasNext || page < Number(movies.numPages);
        }
        // Rankings can shift between requests. Carry only the last page's IDs.
        var next = [page + 1];
        result = result.filter(function (item) {
            var id = item.link.replace(/\/$/, "").split("/").pop();
            next.push(id);
            return cursor.indexOf(id) < 0;
        });
        return Response.success(result, hasNext ? next.join(",") : "");
    } catch (e) { return errorResponse(e); }
}
