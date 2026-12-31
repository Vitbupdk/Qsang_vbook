load("config.js");

function execute(url, page) {
    var id = wbMblogIdFromUrl(url);
    if (!id) return Response.error("URL bài đăng Weibo không hợp lệ.");
    if (!page || page === "1") {
        var mblog = wbFetchMblog(url);
        if (!mblog) return Response.error(WEIBO_LAST_ERROR || WEIBO_LOGIN_MESSAGE);
        var user = mblog.user || {};
        var actualId = String(mblog.id || mblog.mid);
        var content = wbMblogHtml(mblog);
        var info = mblog.page_info;
        if (info && info.type === "article" && /^https?:\/\/(?:card\.weibo\.com|(?:www\.)?weibo\.com)\//.test(String(info.page_url || ""))) {
            var fullArticle = wbArticleHtml(info.page_url);
            var res = fullArticle ? null : wbFetch(String(info.page_url), { method: "GET" });
            var doc = res && res.ok ? res.html() : null;
            var article = doc ? doc.select(".f-art, article, .article").first() : null;
            if (fullArticle) {
                content += fullArticle;
            } else if (article && wbTrim(article.text())) {
                article.select("script, style, iframe, .ads").remove();
                content += wbNormalizeArticleHtml(String(article.html()));
            } else {
                content += '<p><a href="' + wbEscapeAttr(info.page_url) + '">Mở bài viết dài trên Weibo</a></p>';
            }
        } else if (mblog.isLongText && !(mblog.longText && mblog.longText.longTextContent)) {
            content += '<p><a href="' + wbEscapeAttr(BASE_URL + "/detail/" + actualId) + '">Mở toàn văn trên Weibo</a></p>';
        }
        if (!content) return Response.error("Bài đăng Weibo không có nội dung đọc được.");
        var next = Number(mblog.comments_count) > 0 ? JSON.stringify({ id: actualId, author: String(user.id || ""), max_id: "0", max_id_type: "0" }) : "";
        return Response.success([{
            id: actualId,
            floor: "1",
            url: BASE_URL + "/detail/" + actualId,
            is_op: true,
            time: wbTrim(mblog.created_at),
            user: { id: String(user.id || ""), name: wbTrim(user.screen_name) || "微博用户", avatar: wbImageUrl(user.profile_image_url), link: user.id ? BASE_URL + "/u/" + user.id : "" },
            content: content,
            content_format: "html",
            headers: wbHeaders(),
            likes: Number(mblog.attitudes_count) || 0
        }], next);
    }

    var cursor;
    try {
        cursor = JSON.parse(page);
    } catch (error) {
        return Response.error("Trang bình luận Weibo không hợp lệ.");
    }
    if (!cursor || !/^\d+$/.test(String(cursor.id)) || cursor.max_id === undefined) return Response.error("Trang bình luận Weibo không hợp lệ.");
    var json = wbFetchJson(wbBuildUrl(BASE_URL + "/comments/hotflow", {
        id: cursor.id, mid: cursor.id, max_id: cursor.max_id, max_id_type: cursor.max_id_type || "0"
    }));
    if (!json) return Response.error(WEIBO_LAST_ERROR || WEIBO_LOGIN_MESSAGE);
    if (Number(json.ok) !== 1 || !json.data || !Array.isArray(json.data.data)) {
        return Response.error(String(json.msg || "Không lấy được bình luận Weibo.") + " " + WEIBO_LOGIN_MESSAGE);
    }
    var data = [];
    var list = json.data.data;
    for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || !(item.idstr || item.id)) continue;
        var author = item.user || {};
        var body = wbTextHtmlToParagraphs(item.text || "");
        if (item.pic) body += wbInlineImage(item.pic);
        if (!body) continue;
        data.push({
            id: String(item.idstr || item.id),
            is_op: !!cursor.author && String(author.id) === cursor.author,
            time: wbTrim(item.created_at),
            user: { id: String(author.id || ""), name: wbTrim(author.screen_name) || "微博用户", avatar: wbImageUrl(author.profile_image_url), link: author.id ? BASE_URL + "/u/" + author.id : "" },
            content: body,
            content_format: "html",
            headers: wbHeaders(),
            likes: Number(item.like_count) || 0
        });
    }
    var maxId = String(json.data.max_id_str || json.data.max_id || "0");
    var token = data.length && maxId !== "0" && maxId !== String(cursor.max_id) ? JSON.stringify({
        id: cursor.id, author: cursor.author, max_id: maxId, max_id_type: String(json.data.max_id_type || "0")
    }) : "";
    return Response.success(data, token);
}
