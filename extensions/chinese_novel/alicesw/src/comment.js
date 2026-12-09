// comment.js — binh luan truyen alicesw qua /api/v1/comments.
// Input do detail.js truyen: BASE_URL + /api/v1/comments?target_type=book&target_id=<id>&limit=20
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function execute(input, next) {
    input = safeString(input);
    if (!input) return Response.success([], "");
    if (!next) next = "1";
    var page = parseInt(next, 10);
    if (!page || page < 1) page = 1;

    var sep = input.indexOf("?") !== -1 ? "&" : "?";
    var targetUrl = input + sep + "page=" + page;
    var response = fetchPage(targetUrl);
    if (!response.ok) return Response.error("Không tải được bình luận (HTTP " + response.status + ")");
    var json = parseJsonResponse(response);
    if (!json || !json.data || !json.data.comments) {
        return Response.success([], "");
    }

    var comments = json.data.comments;
    var data = [];
    for (var i = 0; i < comments.length; i++) {
        var c = comments[i];
        if (!c) continue;
        var user = c.user || {};
        var name = cleanText(user.nickname) || "匿名";
        var avatar = resolveCoverUrl(user.avatar_url);
        var content = cleanText(c.content);
        if (!content) continue;
        var parts = [];
        if (c.created_at) parts.push(cleanText(c.created_at));
        if (c.like_count && c.like_count > 0) parts.push("赞: " + c.like_count);
        if (c.reply_count && c.reply_count > 0) parts.push("回复: " + c.reply_count);
        data.push({
            name: name,
            avatar: avatar,
            content: content,
            description: parts.join(" · "),
            replies: []
        });
    }

    var totalPages = parseInt(json.data.total_pages, 10) || 1;
    var hasMore = Boolean(json.data.has_more) || page < totalPages;
    var nextToken = (hasMore && data.length > 0) ? String(page + 1) : "";
    return Response.success(data, nextToken);
}
