load('config.js');
load('reader_comments.js');
load('crypto.js');

function execute(input, page) {
    var mode = getCommentsMode();
    if (mode === "off") return Response.success([], "");
    var sort = "0";
    var bookId;
    var options = {};
    input = String(input || "");
    if (/^\s*\{/.test(input)) {
        try {
            options = JSON.parse(input);
            bookId = parseBookId(String(options.bookId || ""));
            sort = String(options.sort) === "1" ? "1" : "0";
        } catch (e) { return Response.error("Tham số bình luận không hợp lệ."); }
    } else {
        bookId = parseBookId(input);
    }
    if (!bookId) return Response.error("Không xác định được book id.");

    var payload;
    if (options.kind) {
        if (["paragraph", "chapter"].indexOf(options.kind) < 0 || !/^\d+$/.test(String(options.chapterId || "")) ||
            (options.kind === "paragraph" && !/^[0-9a-f]{8}$/.test(String(options.paragraphId || "")))) return Response.error("Tham số bình luận chương không hợp lệ.");
        options.bookId = bookId;
        try { payload = readerCommentPage(options, page); }
        catch (error) { return Response.error("Không tải được bình luận chương/đoạn Qimao."); }
    } else {
        var bizId = getCommentBizId(bookId);
        var params = {
            book_id: bookId,
            circle_id: bookId,
            need_common: "0",
            sort: sort,
            tag_id: "1"
        };
        if (bizId) params = { biz_id: bizId, hot: sort === "0" ? "1" : "0" };
        if (page && page !== "1") params.next_id = String(page);
        signParams(params);

        try {
            var token = getReviewToken();
            if (!token) return Response.error("Không lấy được phiên khách để tải bình luận Qimao.");
            var response = fetch(REVIEW_API_HOST + (bizId ? "/api/v1/community/story/comment-list?" : "/api/v2/community/book-evaluates?") + queryString(params), {
                method: "GET",
                headers: reviewHeaders(token)
            });
            if (!response || !response.ok) return Response.error("Không tải được bình luận Qimao.");
            var json = response.json();
            payload = json && json.data;
            if (!payload || !Array.isArray(payload.list)) return Response.error("Dữ liệu bình luận Qimao không hợp lệ.");
        } catch (error) { return Response.error("Lỗi kết nối hoặc dữ liệu bình luận Qimao."); }
    }
    var rows = payload.list;
    var comments = [];

    for (var i = 0; i < rows.length; i++) {
        var item = rows[i] || {};
        var user = item.user_info || item.user || {};
        var content = String(item.content || item.comment_content || "").trim();
        if (!content && (item.pic_info || item.image_list || item.pic_list || item.comment_pic)) content = "[Ảnh / sticker]";
        if (!content) continue;

        var description = [];
        if (item.eval_rating) description.push("⭐ " + item.eval_rating);
        if (item.like_count) description.push("Like " + item.like_count);
        var replyCount = item.reply_count != null ? item.reply_count : item.sub_comment_count;
        if (Number(replyCount) > 0) description.push("Trả lời " + replyCount);
        appendCommentIdentity(description, item, user);

        comments.push({
            name: String(user.nickname || user.user_name || item.nickname || "Độc giả Qimao"),
            avatar: String(user.avatar || user.head_image || item.avatar || ""),
            content: cleanComment(content),
            description: description.join(" · "),
            replies: loadReplies(bookId, item, mode, options)
        });
    }

    var next = rows.length && payload.next_id ? String(payload.next_id) : "";
    if (next === "1" || (page && next === String(page))) next = "";
    return Response.success(comments, next);
}

function loadReplies(bookId, comment, mode, context) {
    if (mode === "off" || !(comment.comment_id || comment.id || comment.biz_id) || !(Number(comment.reply_count != null ? comment.reply_count : comment.sub_comment_count) > 0)) return [];
    var replies = [];
    var cursor = "";
    var seenCursors = {};
    var seenItems = {};
    var seenPages = {};
    while (true) {
        var params = {
            book_id: String(bookId),
            comment_id: String(comment.comment_id || comment.id || ""),
            next_id: cursor,
            size: String(mode === "full" ? 20 : 20 - replies.length)
        };
        if (comment.biz_id && !(context && context.kind)) {
            params = { biz_id: String(comment.biz_id), next_id: cursor, size: params.size, exclude_biz_ids: "", creator_uid: "", from: "" };
        }
        signParams(params);
        var data;
        try {
            if (context && context.kind) {
                params.from = "";
                delete params.sign;
                if (context.kind === "chapter") {
                    params.chapter_id = String(context.chapterId);
                    params.exclude_reply_ids = "";
                }
                data = readerCommentRequest(context.kind === "paragraph" ? "/api/v1/paragraph/detail" : "/api/v1/comment/detail", params, context.kind === "paragraph");
            } else {
                var token = getReviewToken();
                if (!token) break;
                var response = fetch(REVIEW_API_HOST + (comment.biz_id ? "/api/v1/community/comment/detail?" : "/api/v1/comment/detail?") + queryString(params), {
                    method: "GET",
                    headers: reviewHeaders(token)
                });
                if (!response || !response.ok) break;
                var json = response.json();
                data = json && json.data;
            }
            if (!data) break;
        } catch (error) { break; }
        var detail = data.comment_detail || {};
        var rows = detail.reply_list || detail.comment_list || data.reply_list || data.comment_list || [];
        if (!Array.isArray(rows) || !rows.length) break;
        var pageKey = "$" + JSON.stringify(rows);
        if (seenPages[pageKey]) break;
        seenPages[pageKey] = true;
        var before = replies.length;
        for (var i = 0; i < rows.length; i++) {
            var item = rows[i] || {};
            var id = item.comment_id || item.id;
            if (id && seenItems["$" + id]) continue;
            if (id) seenItems["$" + id] = true;
            var user = item.user_info || item.user || {};
            var reference = item.reference || {};
            var meta = [];
            var referenceName = (reference.user_info || {}).nickname || reference.nickname;
            if (referenceName) meta.push("Trả lời " + referenceName);
            if (reference.content) meta.push(String(reference.content));
            if (item.like_count) meta.push("Like " + item.like_count);
            appendCommentIdentity(meta, item, user);
            replies.push({
                name: String(user.nickname || user.user_name || item.nickname || "Độc giả Qimao"),
                avatar: String(user.avatar || user.head_image || item.avatar || ""),
                content: cleanComment(item.content || item.comment_content || ((item.pic_info || item.image_list || item.pic_list || item.comment_pic) ? "[Ảnh / sticker]" : "")),
                description: meta.join(" · "),
                replies: []
            });
            if (mode !== "full" && replies.length >= 20) break;
        }
        if (replies.length === before || (mode !== "full" && replies.length >= 20)) break;
        var next = String(detail.next_id || data.next_id || "");
        if (!next || next === cursor || seenCursors["$" + next]) break;
        seenCursors["$" + next] = true;
        cursor = next;
    }
    return replies;
}

// v3.9.87 supplies identity fields either on the user or the comment itself.
function appendCommentIdentity(parts, item, user) {
    var time = item.comment_time || item.create_time || item.time;
    if (time) parts.push(String(time));
    var level = user.level != null ? user.level : item.level;
    if (Number(level) > 0) parts.push("Lv." + level);
    var vip = user.is_vip != null ? user.is_vip : item.is_vip;
    var yearVip = user.year_vip_show != null ? user.year_vip_show : item.year_vip_show;
    if (String(vip) === "1" || String(yearVip) === "1") parts.push("VIP");
    var author = user.is_author != null ? user.is_author : item.is_author;
    var role = user.role != null ? user.role : item.role;
    if (String(author) === "1" || String(role) === "1") parts.push("Tác giả");
    var medal = user.on_medal || item.on_medal || {};
    if (medal.alias_name) parts.push(String(medal.alias_name));
    var badge = user.badge_info || item.badge_info || {};
    if (badge.badge || item.badge) parts.push(String(badge.badge || item.badge));
    var honor = user.honor_info || item.honor_info || {};
    if (honor.tag_title) parts.push(String(honor.tag_title));
}

function cleanComment(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\r\n|\r|\n/g, "<br>")
        .trim();
}

// Resolve only while loading comments; detail/off never starts a guest session.
function getCommentBizId(bookId) {
    try {
        var params = signParams({ book_privacy: "1", bookid: String(bookId), ex_bookids: "" });
        var headers = getCommonHeaders();
        headers["Content-Type"] = "application/x-www-form-urlencoded";
        var response = fetch(API_BC_HOST + "/api/v1/story/detail", { method: "POST", headers: headers, body: queryString(params) });
        if (!response || !response.ok) return "";
        var json = response.json();
        var data = json && json.data;
        return data && String(data.reader_type) === "4" ? String((data.comment_info || {}).biz_id || "") : "";
    } catch (error) { return ""; }
}
