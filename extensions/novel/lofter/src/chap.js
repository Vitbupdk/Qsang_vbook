load("config.js");
load("content.js");
function execute(url) {
    try {
        var book=identity(url);
        if (book.kind !== "post") return Response.error("请选择合集中的章节。");
        var body=readPostContent(book);
        return Response.success(body.html,postTitle(body.post));
    } catch (e) { return Response.error(String(e.message || e)); }
}
