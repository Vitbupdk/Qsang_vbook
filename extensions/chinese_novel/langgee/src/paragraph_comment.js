load('config.js');

function execute(input, next) {
    if (!commentsEnabled()) return Response.success([], "");
    var itemId = getQuery(input, "item_id");
    var para = getQuery(input, "para");
    var source = paragraphCommentSource(getQuery(input, "source") || "番茄");
    if (!itemId || !para || !source) return Response.error("Liên kết bình luận đoạn không hợp lệ");
    var path = "/para_review?book_id=" + encodeURIComponent(getQuery(input, "book_id"))
        + "&item_id=" + encodeURIComponent(itemId) + "&para=" + encodeURIComponent(para)
        + "&item_version=" + encodeURIComponent(getQuery(input, "item_version") || "0")
        + "&source=" + encodeURIComponent(source);
    var commentId = getQuery(input, "comment_id");
    if (commentId) path += "&comment_id=" + encodeURIComponent(commentId);
    else path += "&hot=1";
    if (next) path += "&cursor=" + encodeURIComponent(next);
    var json = parseApi(apiRequest(path));
    if (!json || Number(json.code) !== 0 || !json.data) {
        return Response.error(errorMessage(json, "Không thể tải bình luận đoạn " + source));
    }
    var data = json.data;
    var rows = commentId ? data.replies : data.comments;
    if (Object.prototype.toString.call(rows) !== "[object Array]") {
        return Response.error("Nguồn trả dữ liệu bình luận đoạn không hợp lệ");
    }
    if (!commentId && !next && Array.isArray(data.hot_comments)) rows = data.hot_comments.concat(rows);
    var seen = {};
    var output = [];
    rows.forEach(function(row) {
        if (!row) return;
        var id = row.comment_id || row.reply_id;
        if (id && seen[id]) return;
        if (id) seen[id] = true;
        var entry = mapParagraphComment(row);
        if (!commentId && row.comment_id && Number(row.reply_count) > entry.replies.length) {
            entry.reply_count = Number(row.reply_count);
            entry.reply = {input: input + "&comment_id=" + encodeURIComponent(row.comment_id), script: "paragraph_comment.js"};
        }
        output.push(entry);
    });
    return Response.success(output, data.has_more && data.next_cursor ? String(data.next_cursor) : "");
}

function mapParagraphComment(row) {
    var user = row.user || {};
    var meta = [];
    if (row.create_time) meta.push(String(row.create_time));
    if (row.like_count) meta.push("Like " + row.like_count);
    var text = String(row.content || "");
    if (row.reply_to_user && row.reply_to_user.user_name) text = "@" + row.reply_to_user.user_name + ": " + text;
    var replies = Array.isArray(row.replies) ? row.replies : [];
    return {
        name: user.user_name || "Ẩn danh",
        avatar: user.user_avatar || "",
        content: text || (row.image_url ? "[Bình luận bằng hình ảnh]" : ""),
        description: meta.join(" · "),
        replies: replies.filter(function(reply) { return !!reply; }).map(mapParagraphComment)
    };
}
