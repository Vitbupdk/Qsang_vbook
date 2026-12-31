load("config.js");
function execute(url) {
    try {
        var book=novelIdentity(url);
        if (book.kind === "post") return Response.success([{name:postTitle(book.post),url:link("novelPost",book.blog,book.id),lock:book.post.needPay === true,pay:paid(book.post)}]);
        var cursor=param(url,"offset") || "0", chapters=[], seen={};
        if (!/^\d+$/.test(cursor)) return Response.error("合集分页参数无效。");
        var data=fetchBook(book,Number(cursor),true), items=data.items || [];
        for (var i=0;i<items.length;i++) {
            var post=postOf(items[i]);
            if (!readablePost(post)) continue;
            var id=post.id || post.postId, blog=post.blogId || book.blog;
            if (!id) continue;
            var href=link("post",blog,id);
            if (seen[href]) continue;
            seen[href]=true;
            chapters.push({name:postTitle(post),url:href,lock:post.needPay === true,pay:paid(post)});
        }
        return Response.success(chapters);
    } catch (e) { return Response.error(String(e.message || e)); }
}
