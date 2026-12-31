load("config.js");
function execute(url) {
    try {
        var book=novelIdentity(url);
        if (book.kind === "post") {
            var post=book.post, blog=post.blogInfo || {};
            return Response.success({name:postTitle(post),author:blog.blogNickName || blog.blogName || "",cover:cover(post),
                description:plain(post.digest),detail:"1 篇",url:link("novelPost",book.blog,book.id),type:"novel",format:"novel",locale:"zh-CN",ongoing:false});
        }
        var data=fetchBook(book,0,false), collection=data.collection, author=data.blogInfo || {};
        if (!collection || !collection.name) return Response.error("LOFTER 未返回有效的合集信息。");
        return Response.success({name:collection.name,author:author.blogNickName || author.blogName || "",cover:cover({coverUrl:collection.coverUrl,blogInfo:author}),
            description:plain(collection.description),detail:String(collection.postCount || 0)+" 篇",url:link("collection",book.blog,book.id),type:"novel",format:"novel",locale:"zh-CN"});
    } catch (e) { return Response.error(String(e.message || e)); }
}
