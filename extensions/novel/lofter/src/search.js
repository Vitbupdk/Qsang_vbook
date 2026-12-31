load("config.js");
function execute(key, page) {
    try {
        key=String(key || "").trim();
        if (!key) return Response.success([],"");
        var prefix=key.charAt(0), kind=prefix === "@" ? "blog" : prefix === "。" ? "post" : "collection";
        if (prefix === "%") return Response.error("暂不支持推荐列表（%），请使用 #名称 搜索合集。");
        if (prefix === "@" || prefix === "#" || prefix === "＃" || prefix === "。") key=key.substring(1).trim();
        var offset=page ? Number(page) : 0;
        if (!isFinite(offset) || offset<0) offset=0;
        var limit=kind === "blog" ? 10 : 20;
        var endpoint=prefix === "。" ? (offset === 0 ? "v2/all" : "all/post") : kind;
        var data=api("/newsearch/"+endpoint+".json?key="+encodeURIComponent(key)+"&limit="+limit+"&offset="+offset+"&sortType=0&version=1");
        var items=[], result=[],seen={};
        function append(list, itemKind) {
            for (var n=0;n<list.length;n++) items.push({value:list[n],kind:itemKind});
        }
        if (prefix === "。") {
            if (data.collection) append([data.collection],"collection");
            append(data.collections || [],"collection");
        }
        if (data.insertion) append([data.insertion],kind);
        append(data[kind === "blog" ? "blogs" : kind === "collection" ? "collections" : "posts"] || [],kind);
        for (var i=0;i<items.length;i++) {
            var item=postOf(items[i].value), itemKind=items[i].kind;
            if (!item) continue;
            if (itemKind === "post" && !readablePost(item)) continue;
            var parent=itemKind === "post" && item.postCollection;
            if (parent && /^\d+$/.test(String(parent.id || "")) && /^\d+$/.test(String(parent.blogId || "")) && parent.name && Number(parent.postCount) !== 0) {
                item=parent;
                itemKind="collection";
            }
            if (itemKind === "collection" && Number(item.postCount) === 0) continue;
            var blog=item.blogId || (item.blogInfo && item.blogInfo.blogId), id=itemKind === "blog" ? blog : item.id || item.postId;
            if (!blog || !id) continue;
            var url=link(itemKind,blog,id);
            if (seen[url]) continue;
            seen[url]=true;
            var row={name:(itemKind === "collection" ? "#"+item.name : itemKind === "blog" ? "@"+item.blogNickName : postTitle(item)),link:url,
                cover:cover(item),host:BASE_URL,description:plain(item.description || item.selfIntro || item.digest || (item.blogInfo && item.blogInfo.blogNickName) || item.blogName)};
            if (itemKind === "post") row.type="forum";
            else if (itemKind === "blog") row.action={type:"list",name:row.name,script:"threads.js",input:url};
            else row.type="novel";
            result.push(row);
        }
        var next=data.offset != null && Number(data.offset)>offset ? String(data.offset) : "";
        if (kind === "post" && offset === 0 && !result.length && !next) return Response.error("LOFTER 未返回此关键词的帖子。请尝试 #"+key+" 搜索合集，或在原站检查登录状态后重试。");
        return Response.success(result,next);
    } catch (e) { return Response.error(String(e.message || e)); }
}
