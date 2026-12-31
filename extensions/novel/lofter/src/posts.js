load("config.js");
load("content.js");
function commentPage(book, offset, parent) {
    var data=api((parent ? "/comment/l2/page/abtest.json?" : "/comment/l1/page.json?")+"postId="+book.id+"&blogId="+book.blog+
        (parent ? "&id="+parent+"&fromSrc=&fromId=" : "&needGift=1&openFansVipPlan=0&dunType=1")+"&offset="+offset);
    if (!Array.isArray(data.list)) throw new Error("LOFTER 返回了无效的评论列表。");
    if (Number(data.showStatus)>0 && !data.list.length && !(data.hotList || []).length) throw new Error(plain(data.msg) || "LOFTER 未向当前会话提供评论，请在原站检查。");
    return data;
}
function commentRows(data, first) {
    return (first ? data.hotList || [] : []).concat(data.list || []);
}
function commentPost(row) {
    var user=row.publisherBlogInfo || {}, html=esc(row.content).replace(/\r?\n/g,"<br>"), emotes=row.emotes || [];
    for (var i=0;i<emotes.length;i++) {
        var emote=emotes[i];
        if (emote && emote.name && /^https?:\/\//i.test(emote.url || "")) html=html.split(esc(emote.name)).join('<img src="'+esc(emote.url)+'" alt="'+esc(emote.name)+'">');
    }
    html="<p>"+html+"</p>"+attachedImages(row.images);
    var result={id:"comment-"+row.id,user:{id:String(user.blogId || ""),name:user.blogNickName || user.blogName || "LOFTER 用户",avatar:user.bigAvaImg || ""},
        content:html,content_format:"html",time:row.publishTime || "",likes:Number(row.likeCount) || 0};
    if (row.replyBlogInfo) result.reply_to={user:row.replyBlogInfo.blogNickName || row.replyBlogInfo.blogName || "LOFTER 用户"};
    else if (row.quote) result.reply_to={user:row.quote.blogNickName || row.quote.publisherBlogInfo && row.quote.publisherBlogInfo.blogNickName || ""};
    return result;
}
function nextCursor(data, offset) {
    var next=data.offset != null && Number(data.offset)>=0 ? String(data.offset) : "";
    if (next === String(offset)) throw new Error("LOFTER 返回了重复的评论游标，请重试。");
    return next;
}
function replyToken(roots, offset, next) {
    return roots.length ? JSON.stringify({roots:roots,offset:offset,next:next}) : next;
}
function execute(url, page) {
    try {
        var book=identity(url), first=!page, rows=[], seen={}, state=null;
        if (book.kind !== "post") return Response.error("请从合集或作者列表打开帖子。");
        if (page && page.charAt(0) === "{") {
            state=JSON.parse(page);
            if (!Array.isArray(state.roots) || !state.roots.length || !/^\d+$/.test(String(state.offset)) || !/^(?:\d+)?$/.test(String(state.next))) return Response.error("分页参数无效。");
            var root=state.roots[0];
            if (!root || !/^\d+$/.test(String(root.id))) return Response.error("评论参数无效。");
            var replies=commentPage(book,state.offset,root.id), list=replies.list || [];
            for (var j=0;j<list.length;j++) {
                if (!list[j] || !list[j].id || seen[String(list[j].id)]) continue;
                seen[String(list[j].id)]=true;
                var reply=commentPost(list[j]);
                if (!reply.reply_to) reply.reply_to={user:root.name};
                rows.push(reply);
            }
            var replyNext=nextCursor(replies,state.offset);
            if (!replyNext) state.roots.shift();
            return Response.success(rows,replyToken(state.roots,replyNext || "0",state.next));
        }
        var offset=page ? Number(page) : 0;
        if (!isFinite(offset) || offset<0) return Response.error("分页参数无效。");
        if (first) {
            var body=readPostContent(book), post=body.post, author=post.blogInfo || {}, title=plain(post.title);
            rows.push({id:"post-"+book.id,is_op:true,user:{id:book.blog,name:author.blogNickName || author.blogName || "LOFTER 作者",avatar:author.bigAvaImg || ""},
                content:(title ? "<p><b>"+esc(title)+"</b></p>" : "")+body.html,content_format:"html",time:post.publishTime || ""});
        }
        var data;
        try {
            data=commentPage(book,offset,"");
        } catch (commentError) {
            if (!first) throw commentError;
            rows[0].content+="<hr><p>[评论加载失败] "+esc(commentError.message || commentError)+"</p>";
            return Response.success(rows,"");
        }
        var comments=commentRows(data,first), roots=[];
        for (var i=0;i<comments.length;i++) {
            var row=comments[i];
            if (!row || !row.id || seen[String(row.id)]) continue;
            seen[String(row.id)]=true;
            var item=commentPost(row);
            rows.push(item);
            if (Number(row.l2Count)>0) roots.push({id:String(row.id),name:item.user.name});
        }
        // Finish each reply cursor before resuming the next page of root comments.
        return Response.success(rows,replyToken(roots,"0",nextCursor(data,offset)));
    } catch (e) { return Response.error(String(e.message || e)); }
}
