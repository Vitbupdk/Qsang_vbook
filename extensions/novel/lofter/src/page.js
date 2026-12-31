load("config.js");
function execute(url) {
    try {
        var book=novelIdentity(url);
        if (book.kind === "post") return Response.success([link("novelPost",book.blog,book.id)]);
        var offset=0, visited={}, pages=[], next="";
        do {
            if (visited[String(offset)]) throw new Error("LOFTER 返回了重复的合集游标。");
            visited[String(offset)]=true;
            var data=fetchBook(book,offset,true), items=data.items || [];
            for (var i=0;i<items.length;i++) {
                var post=postOf(items[i]);
                if (readablePost(post) && (post.id || post.postId)) {
                    pages.push(link("collection",book.blog,book.id)+"&offset="+offset);
                    break;
                }
            }
            next=data.offset != null && Number(data.offset)>=0 ? String(data.offset) : "";
            // LOFTER can return -1 after a full 50-item page even when postCount confirms more items.
            if (!next && items.length === 50 && data.collection && Number(data.collection.postCount)>offset+items.length) next=String(offset+items.length);
            if (next && !/^\d+$/.test(next)) throw new Error("LOFTER 返回了无效的合集游标。");
            offset=Number(next);
        } while (next);
        if (!pages.length) return Response.error("此合集没有可阅读的文字帖或图片帖。");
        return Response.success(pages);
    } catch (e) { return Response.error(String(e.message || e)); }
}
