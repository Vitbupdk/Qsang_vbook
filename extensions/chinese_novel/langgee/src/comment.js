load('config.js');

function execute(input, page) {
    if (!commentsEnabled()) return Response.success([], "");

    var bookId = getQuery(input, "book_id");
    var rawSource = getQuery(input, "source");
    var source = String(rawSource || "").replace(/^(?:svip_|vip_)/, "");
    var cursor = page || "";
    if (!bookId || !source) return Response.success([], "");

    if (source === "番茄") return loadFanqieComments(bookId, cursor);
    if (source === "七猫") return loadQimaoComments(bookId, cursor);
    return Response.success([], "");
}

function loadFanqieComments(bookId, cursor) {
    var path = "/api/fanqie/comment/book/list?book_id=" + encodeURIComponent(bookId) + "&count=20";
    if (cursor) path += "&cursor=" + encodeURIComponent(cursor);
    var json = parseApi(apiRequest(path));
    if (!json || json.code !== 0 || !json.data) {
        return Response.error(errorMessage(json, "Không thể tải bình luận Fanqie"));
    }

    var comments = [];
    (json.data.data_list || []).forEach(function(row) {
        var comment = row && row.comment ? row.comment : {};
        var common = comment.common || {};
        var baseInfo = common.user_info && common.user_info.base_info
            ? common.user_info.base_info : {};
        var stat = comment.stat || {};
        var expand = comment.expand || {};
        var meta = [];
        if (common.create_timestamp) meta.push(formatTimestamp(common.create_timestamp * 1000));
        if (stat.digg_count) meta.push("Like " + stat.digg_count);
        if (stat.reply_count) meta.push(stat.reply_count + " phản hồi");
        if (expand.score_suffix_text) meta.push(expand.score_suffix_text);
        comments.push({
            name: baseInfo.user_name || "Ẩn danh",
            avatar: baseInfo.user_avatar || "",
            content: common.content && common.content.text ? common.content.text : "",
            description: meta.join(" · "),
            replies: []
        });
    });

    var info = json.data.common_list_info || {};
    var next = info.has_more && info.cursor ? String(info.cursor) : "";
    return Response.success(comments, next);
}

function loadQimaoComments(bookId, cursor) {
    var path = "/api/qimao/comment/book/list?book_id=" + encodeURIComponent(bookId)
        + "&sort=0&tag_id=1";
    if (cursor) path += "&next_id=" + encodeURIComponent(cursor);
    var json = parseApi(apiRequest(path));
    if (!json || json.code !== 0 || !json.data) {
        return Response.error(errorMessage(json, "Không thể tải bình luận Qimao"));
    }

    var comments = [];
    (json.data.list || []).forEach(function(item) {
        var user = item.user_info || {};
        var meta = [];
        if (item.comment_time) meta.push(item.comment_time);
        if (item.like_count) meta.push("Like " + item.like_count);
        if (item.reply_count) meta.push(item.reply_count + " phản hồi");
        if (item.extend_msg) meta.push(item.extend_msg);
        comments.push({
            name: user.nickname || item.nickname || "Ẩn danh",
            avatar: user.avatar || item.avatar || "",
            content: item.content || "",
            description: meta.join(" · "),
            replies: []
        });
    });
    return Response.success(comments, json.data.next_id ? String(json.data.next_id) : "");
}

function formatTimestamp(value) {
    var date = new Date(Number(value));
    if (isNaN(date.getTime())) return "";
    function pad(number) {
        return number < 10 ? "0" + number : String(number);
    }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate())
        + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
}
