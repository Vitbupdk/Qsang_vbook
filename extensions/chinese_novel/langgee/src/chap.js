load('config.js');

function execute(url) {
    var itemId = getQuery(url, "item_id");
    var source = getQuery(url, "source");
    var tab = getQuery(url, "tab") || "小说";
    var chapterTitle = getQuery(url, "chapter_title");
    if (!itemId || !source) return Response.error("Liên kết chương không hợp lệ");

    var body = {
        html: "",
        item_id: itemId,
        source: source,
        tab: tab,
        tone_id: "4",
        variable: JSON.stringify({ custom: "" }),
        version: SOURCE_VERSION,
        app: "阅读神评表情",
        god: false
    };
    var paragraphComments = commentsEnabled() && tab === "小说" && !!paragraphCommentSource(source);
    var json = requestContent(body, paragraphComments);
    if (!json || json.code !== 0 || !json.content) {
        return Response.error(errorMessage(json, "Chương trống hoặc cần qttoken có quyền VIP/SVIP"));
    }
    var content = String(json.content || "");
    if (paragraphComments) content = convertParagraphComments(content, getQuery(url, "book_id"), source);
    if (!/<p(?:\s|>)/i.test(content)) content = content.replace(/\r?\n/g, "<br><br>");
    return Response.success(content, chapterTitle);
}

function convertParagraphComments(content, bookId, source) {
    // Langgee's Legado markers are self-closing; preserve paragraph text and layout.
    return content.replace(/<comment\b([^>]*)\/?>/gi, function(tag, attributes) {
        var ident = attributes.match(/\bident="([^"]*)"/i);
        var count = attributes.match(/\bcount="(\d+)"/i);
        if (!ident || !count || Number(count[1]) <= 0) return "";
        var input = ident[1].replace(/&amp;/g, "&");
        var itemId = getQuery(input, "item_id");
        var para = getQuery(input, "para") || getQuery(input, "paragraph_id");
        var reviewSource = paragraphCommentSource(getQuery(input, "source") || source);
        if (!itemId || !para || !reviewSource) return "";
        input = "/para_review?book_id=" + encodeURIComponent(getQuery(input, "book_id") || bookId || "")
            + "&item_id=" + encodeURIComponent(itemId) + "&para=" + encodeURIComponent(para)
            + "&item_version=" + encodeURIComponent(getQuery(input, "item_version") || "0")
            + "&source=" + encodeURIComponent(reviewSource);
        return '<comment count="' + count[1] + '" input="' + input.replace(/&/g, "&amp;")
            + '" script="paragraph_comment.js"></comment>';
    });
}
