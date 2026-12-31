load("config.js");
function execute(url, page) {
    try {
        var book=identity(url), offset=page ? Number(page) : 0, visited={}, rows=[], seen={};
        if (book.kind === "post") return Response.error("请选择合集或作者。");
        if (!isFinite(offset) || offset<0) return Response.error("分页参数无效。");
        var next="";
        do {
            if (visited[String(offset)]) throw new Error("LOFTER 返回了重复的分页游标，请重试。");
            visited[String(offset)]=true;
            var data=fetchBook(book,offset,true), items=book.kind === "collection" ? data.items || [] : data.posts || [];
            for (var i=0;i<items.length;i++) {
                var post=postOf(items[i]);
                if (!readablePost(post)) continue;
                var blog=post.blogId || book.blog, id=post.id || post.postId;
                if (!id) continue;
                var href=link("post",blog,id);
                if (seen[href]) continue;
                seen[href]=true;
                rows.push({name:(paid(post) ? "[VIP] " : "")+postTitle(post),link:href,type:"forum",host:BASE_URL,
                    cover:cover(post),author:post.blogInfo && post.blogInfo.blogNickName || "",time:post.publishTime || "",description:plain(post.digest)});
            }
            next=data.offset != null && Number(data.offset)>=0 ? String(data.offset) : "";
            if (next && visited[next]) throw new Error("LOFTER 返回了重复的分页游标，请重试。");
            offset=Number(next);
            // Null/media-only pages must not hide later text posts.
        } while (!rows.length && next);
        return Response.success(rows,next);
    } catch (e) { return Response.error(String(e.message || e)); }
}
