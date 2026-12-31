load('shared.js');
function execute(url, page) {
    var browser = null;
    try {
        var id = dyId(url);
        browser = dyBrowser(dyUrl(url));
        dyItem(browser, id);
        var cursor = /^\d+$/.test(String(page || "0")) ? String(page || "0") : "0";
        var json = dyApi(browser, "/aweme/v1/web/comment/list/?device_platform=webapp&aid=6383&aweme_id=" + id + "&cursor=" + cursor + "&count=20");
        var items = (json.comments || []).map(function (row) {
            var user = row.user || {};
            var avatar = user.avatar_thumb && user.avatar_thumb.url_list;
            return {
                name: String(user.nickname || "Douyin"),
                avatar: avatar && avatar.length ? String(avatar[0]) : "",
                content: dyEscape(row.text).replace(/\n/g, "<br>"),
                description: Number(row.digg_count || 0) + " thích · " + Number(row.reply_comment_total || 0) + " phản hồi"
            };
        });
        var next = json.has_more && json.cursor != null && String(json.cursor) !== cursor ? String(json.cursor) : "";
        return Response.success(items, next);
    } catch (e) { return Response.error(String(e)); }
    finally { if (browser) browser.close(); }
}
