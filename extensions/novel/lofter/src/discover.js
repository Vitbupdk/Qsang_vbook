load("config.js");
load("web.js");
function execute(url, page) {
    try {
        url=normalizeUrl(url);
        var path=url.replace(/^https:\/\/[^/]+/,""), offset=page ? Number(page) : 0, result=[], next="", items=[], seen={}, visited={};
        if (/^\/recommendTag(?:\?|$)/.test(path)) return Response.success(tagBoards(siteDoc(url)),"");
        if (/^\/activity(?:\?|$)/.test(path)) {
            items=dwrRead("ActivityTagBean","getHotActivityTags",[10,offset],"/activity");
            for (var a=0;a<items.length;a++) {
                var tag=items[a], name=tag.tagName;
                if (!name) continue;
                var href=BASE_URL+"tag/"+encodeURIComponent(name);
                result.push({name:name,link:href,cover:tag.imageUrl || "",description:String(tag.joinedPostNum || 0)+"参与",action:{type:"list",name:name,script:"discover.js",input:href}});
            }
            return Response.success(result,items.length ? String(offset+10) : "");
        }
        if (/^\/explore\/?(?:\?|$)/.test(path)) {
            var mode=param(url,"type"), tagName=param(url,"tag");
            if (mode !== "recommend" && mode !== "tag") return Response.error("暂不支持此达人分类。");
            if (mode === "tag" && !tagName) return Response.error("分类链接缺少标签。");
            if (!isFinite(offset) || offset<0) return Response.error("分页参数无效。");
            var config=siteDoc(url).select('textarea[name="js"]').text(), fb=/\bfbId\s*:\s*(\d+)/.exec(config);
            var featured=fb ? Number(fb[1]) : 0;
            items=dwrRead("TagBean",mode === "tag" ? "getBlogs" : "getRecommendBlogs",mode === "tag" ? [tagName,10,offset,featured] : [10,offset,featured],path);
            for (var b=0;b<items.length;b++) {
                if (!items[b]) continue;
                var author=items[b].blogInfo || items[b], blog=author.blogId;
                if (!blog) continue;
                var title=author.blogNickName || author.blogName, target=link("blog",blog,blog);
                result.push({name:title,link:target,cover:author.bigAvaImg || "",description:plain(author.selfIntro),action:{type:"list",name:title,script:"threads.js",input:target}});
            }
            return Response.success(result,items.length ? String(offset+10) : "");
        }
        var tagMatch=/^\/tag\/([^/?#]+)/.exec(path), hot=/^\/trend(?:\?|$)/.test(path), state=null;
        if (!hot && !tagMatch) {
            // Resolve a real blog homepage through its own post permalink, preserving the numeric blog ID.
            if (!/^https:\/\/(?!www\.|api\.|m\.)[\w-]+\.lofter\.com\/?(?:\?.*)?$/.test(url)) return Response.error("暂不支持此发现页面。");
            var links=siteDoc(url.replace(/\/?(\?.*)?$/,"/" )).select('a[href*="/post/"]'), book=null;
            for (var c=0;c<links.size();c++) {
                try { book=identity(links.get(c).attr("href")); break; } catch (ignore) {}
            }
            if (!book) return Response.error("LOFTER 未返回此作者的帖子，请检查登录状态。");
            var data=fetchBook({kind:"blog",blog:book.blog,id:book.blog},offset,true);
            items=data.posts || [];
            for (var d=0;d<items.length;d++) {
                var item=forumItem(items[d],book.blog);
                if (item && !seen[item.link]) { seen[item.link]=true;result.push(item); }
            }
            next=data.offset != null && Number(data.offset)>=0 ? String(data.offset) : "";
            if (next === String(offset)) throw new Error("LOFTER 返回了重复的分页游标。");
            return Response.success(result,next);
        }
        if (hot) {
            if (page) state=JSON.parse(page);
            else {
                var text=siteDoc(url).select('textarea[name="js"]').text(), meta=/hostPostMeta\s*:\s*(\{[^}]*\})/.exec(text);
                if (!meta) return Response.error("LOFTER 未返回趋势分页数据。");
                var info=JSON.parse(meta[1]);state={key:info.key,pages:info.pages,index:0};
            }
            if (!state.key || !Array.isArray(state.pages) || !isFinite(state.index) || state.index<0) return Response.error("趋势分页参数无效。");
        }
        do {
            if (hot) {
                if (state.index>=state.pages.length) break;
                items=dwrRead("PostBean","getHotPosts",[state.key,state.pages[state.index]],"/trend");
                state.index++; next=state.index<state.pages.length ? JSON.stringify(state) : "";
            } else {
                if (!isFinite(offset) || offset<0 || visited[String(offset)]) throw new Error("标签分页游标无效或重复。");
                visited[String(offset)]=true;
                var tagData=api("/newapi/tagPosts.json","abFlag=old&product=lofter-android-8.3.20&offset="+offset+"&postYm=&returnGiftCombination=&range=0&firstpermalink=null&type=new&postTypes=&postYmdEt=0&recentDay=0&protectedFlag=1&style=0&postYmdSt=0&tag="+encodeURIComponent(decodeURIComponent(tagMatch[1])));
                items=tagData.list || [];
                next=tagData.offset != null && Number(tagData.offset)>=0 ? String(tagData.offset) : "";
                if (next && visited[next]) throw new Error("LOFTER 返回了重复的标签游标。");
                offset=Number(next);
            }
            for (var i=0;i<items.length;i++) {
                var row=forumItem(items[i],"");
                if (row && !seen[row.link]) { seen[row.link]=true;result.push(row); }
            }
        } while (!result.length && next);
        return Response.success(result,next);
    } catch (e) { return Response.error(String(e.message || e)); }
}
