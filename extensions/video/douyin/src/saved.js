load('shared.js');
function execute(input, page) {
    var browser = null;
    try {
        var liked = input === "liked";
        var folder = /^folder:(\d+)$/.exec(String(input || ""));
        if (input && !liked && !folder) return Response.error("Thư mục Douyin không hợp lệ.");
        var cursor = String(page || "0");
        if (!/^\d+$/.test(cursor)) return Response.error("Trang không hợp lệ. Hãy tải lại tab.");

        browser = dyBrowser(DY_BASE + "/user/self");
        sleep(2500);
        var accountId = dyVerifySession(browser, liked);

        var path, options;
        if (liked) {
            path = "/aweme/v1/web/aweme/favorite/?device_platform=webapp&aid=6383&channel=channel_pc_web&min_cursor=0&whale_cut_token=&cut_version=1&count=18&publish_video_strategy_type=2&sec_user_id=" + encodeURIComponent(accountId) + "&max_cursor=";
        } else if (folder) {
            path = "/aweme/v1/web/collects/video/list/?device_platform=webapp&aid=6383&channel=channel_pc_web&count=20&collects_id=" + encodeURIComponent(folder[1]) + "&cursor=";
        } else {
            path = "/aweme/v1/web/aweme/listcollection/?device_platform=webapp&aid=6383&channel=channel_pc_web&count=10&cursor=";
            options = { formBody: "publish_video_strategy_type=2" };
        }
        var next = cursor;
        // A page can contain just photos; scan a few more pages for videos.
        for (var i = 0; i < 3; i++) {
            var result = dyApi(browser, path + encodeURIComponent(next), options);
            var more = result.has_more === true || Number(result.has_more) === 1;
            if (result.aweme_list === null && !more) return Response.success([], "");
            if (!Array.isArray(result.aweme_list)) return Response.error("Douyin chưa trả danh sách video hợp lệ.");

            var items = dyFeedCards(result.aweme_list);
            var cursorFromServer = String((liked ? result.max_cursor : result.cursor || (folder && result.max_cursor)) || "");
            next = more && /^\d+$/.test(cursorFromServer) && cursorFromServer !== next ? cursorFromServer : "";
            if (items.length || !next) return Response.success(items, next);
        }
        return Response.success([], next);
    } catch (e) { return Response.error(String(e)); }
    finally { if (browser) browser.close(); }
}
