function siteDoc(url) {
    var response=fetch(normalizeUrl(url),{timeout:25000});
    if (!response || !response.ok) throw new Error("无法加载 LOFTER 网页"+(response ? " (HTTP "+response.status+")" : ""));
    var doc=response.html();
    if (/登录|LOGIN/i.test(doc.select("title").text()) || doc.select('input[type="password"]').size() || doc.select('script[src*="/applications/login/"]').size()) throw new Error("请在 VBook 内打开 LOFTER 原站登录后重试。");
    return doc;
}
// DWR is data encoded as variable assignments. Decode literals/references only; never execute it.
function dwrData(text) {
    var objects={}, match, declarations=/var (s\d+)=(\{\}|\[\]);/g;
    while ((match=declarations.exec(text))) objects[match[1]]=match[2] === "[]" ? [] : {};
    var fields=/(s\d+)(?:\.([A-Za-z_]\w*)|\[(\d+)\])=("(?:\\.|[^"\\])*"|[^;\r\n]*);/g;
    while ((match=fields.exec(text))) {
        var object=objects[match[1]], key=match[2] || match[3], literal=match[4], value;
        if (!object || /^(?:__proto__|prototype|constructor)$/.test(key)) continue;
        if (/^s\d+$/.test(literal)) value=objects[literal];
        else if (/^(?:"|null$|true$|false$|-?\d)/.test(literal)) {
            try { value=JSON.parse(literal); } catch (e) { continue; }
        } else continue;
        object[key]=value;
    }
    var callback=/_remoteHandleCallback\('[^']*','[^']*',\[([^\]]*)\]\)/.exec(text);
    if (!callback) throw new Error("LOFTER 未返回有效的网页列表，请检查登录状态后重试。");
    var refs=callback[1] ? callback[1].split(",") : [], result=[];
    for (var i=0;i<refs.length;i++) {
        var name=refs[i].trim();
        if (name === "null") { result.push(null); continue; }
        if (!/^s\d+$/.test(name) || !objects[name]) throw new Error("LOFTER 网页列表格式已变化。");
        result.push(objects[name]);
    }
    return result;
}
function dwrRead(bean, method, args, page) {
    var body="callCount=1\npage="+page+"\nhttpSessionId=\nscriptSessionId=${scriptSessionId}0\nc0-scriptName="+bean+"\nc0-methodName="+method+"\nc0-id=0\nbatchId=0";
    for (var i=0;i<args.length;i++) body+="\nc0-param"+i+"="+(typeof args[i] === "number" ? "number:"+args[i] : "string:"+encodeURIComponent(args[i]));
    var response=fetch(BASE_URL+"dwr/call/plaincall/"+bean+"."+method+".dwr",{method:"POST",body:body,headers:{"Content-Type":"text/plain","Referer":BASE_URL+page.replace(/^\//,"")},timeout:25000});
    if (!response || !response.ok) throw new Error("无法加载 LOFTER 列表"+(response ? " (HTTP "+response.status+")" : ""));
    return dwrData(response.text());
}
function forumItem(item, fallback) {
    var post=postOf(item);
    if (!readablePost(post)) return null;
    var blog=post.blogId || fallback, id=post.id || post.postId;
    if (!blog || !id) return null;
    var author=post.blogInfo || item.blogInfo || {};
    return {name:(paid(post) ? "[VIP] " : "")+postTitle(post),link:link("post",blog,id),type:"forum",host:BASE_URL,
        cover:cover(post),author:author.blogNickName || "",avatar:author.bigAvaImg || "",time:post.publishTime || "",description:plain(post.digest)};
}
function tagBoards(doc) {
    var anchors=doc.select('.itm a.ztag[href*="/tag/"]'), rows=[], seen={};
    for (var i=0;i<anchors.size();i++) {
        var a=anchors.get(i), href=a.attr("href"), m=/\/tag\/([^?#/]+)/.exec(href);
        if (!m) continue;
        var name=decodeURIComponent(m[1]), url=BASE_URL+"tag/"+encodeURIComponent(name);
        if (!name || seen[url]) continue;
        seen[url]=true;
        rows.push({name:name,link:url,cover:a.select("img").attr("src"),action:{type:"list",name:name,script:"discover.js",input:url}});
    }
    if (!rows.length) throw new Error("LOFTER 未返回推荐标签，请检查登录状态后重试。");
    return rows;
}
