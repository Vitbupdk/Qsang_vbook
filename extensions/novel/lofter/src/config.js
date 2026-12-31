var BASE_URL = "https://www.lofter.com/";
var API_URL = "https://api.lofter.com";
try { if (DOMAIN === "https://www.lofter.com/") BASE_URL = DOMAIN; } catch (e) {}
var PRODUCT = "?product=lofter-android-8.3.20";
function esc(value) { return String(value == null ? "" : value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function plain(value) { return String(value || "").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim(); }
function param(url, key) { var m = new RegExp("[?&]" + key + "=([^&#]*)").exec(url); return m ? decodeURIComponent(m[1]) : ""; }
function normalizeUrl(url) {
    url = String(url || "").replace(/^http:/,"https:");
    if (!/^https:\/\/(?:[\w-]+\.)?lofter\.com\//.test(url)) throw new Error("LOFTER 链接无效。");
    return url;
}
function identity(url) {
    url = normalizeUrl(url);
    var m = /^https:\/\/[\w-]+\.lofter\.com\/post\/([0-9a-f]+)_([0-9a-f]+)(?:\/|[?#]|$)/i.exec(url);
    if (m) return {kind:"post",blog:String(parseInt(m[1],16)),id:String(parseInt(m[2],16))};
    if (url.indexOf(API_URL + "/") !== 0) throw new Error("请使用帖子链接，或使用 @作者名 搜索作者。");
    var blog = param(url,"blogid"), id = param(url,"postid"), kind = "post";
    if (url.indexOf("/v1.1/postCollection.api?") > 0) { kind="collection"; id=param(url,"collectionid"); }
    else if (url.indexOf("/v2.0/blogHomePage.api?") > 0) { kind="blog"; id=blog; }
    else if (url.indexOf("/oldapi/post/detail.api?") < 0) throw new Error("暂不支持此 LOFTER 链接类型。");
    if (!/^\d+$/.test(blog) || !/^\d+$/.test(id)) throw new Error("链接缺少有效的 LOFTER ID。");
    return {kind:kind,blog:blog,id:id};
}
function novelIdentity(url) {
    var book=identity(url);
    if (book.kind === "collection") return book;
    if (book.kind !== "post" || param(url,"lofter_forum") === "1") throw new Error("请选择小说合集或文字帖。");
    var data=fetchBook(book,0,false), post=postOf((data.posts || [])[0]), parent=post && post.postCollection;
    if (parent && parent.id && parent.blogId) return identity(link("collection",parent.blogId,parent.id));
    if (!post || Number(post.type) !== 1) throw new Error("此帖子不属于小说合集，请从帖子列表以论坛模式阅读。");
    book.post=post;
    return book;
}
function link(kind, blog, id) {
    return API_URL + (kind === "collection" ? "/v1.1/postCollection.api?blogid=" + blog + "&collectionid=" + id :
        kind === "blog" ? "/v2.0/blogHomePage.api?blogid=" + blog : "/oldapi/post/detail.api?blogid=" + blog + "&postid=" + id) + (kind === "collection" || kind === "novelPost" ? "&lofter_novel=1" : "&lofter_forum=1");
}
function api(path, body) {
    var headers={"Content-Type":"application/x-www-form-urlencoded;charset=utf-8"};
    // VBook fetch uses the app cookie jar, shared with the source website.
    var options={headers:headers,timeout:25000};
    if (body != null) { options.method="POST"; options.body=body; }
    var response=fetch(API_URL + path, options);
    if (!response || !response.ok) throw new Error("无法加载 LOFTER" + (response ? " (HTTP " + response.status + ")" : "") + ".");
    var json;
    try { json=response.json(); } catch (e) { throw new Error("LOFTER 要求登录或验证，或返回了无效数据。"); }
    if (json.meta && Number(json.meta.status) !== 200) throw new Error("LOFTER: " + (json.meta.msg || json.meta.status) + "。请检查登录状态和阅读权限。");
    if (json.code != null && Number(json.code) !== 0 && Number(json.code) !== 200) throw new Error("LOFTER: " + (json.msg || json.code) + "。请检查登录状态和阅读权限。");
    var data=json.response || json.data;
    if (!data || typeof data !== "object") throw new Error("LOFTER 未提供数据。请在 VBook 内打开 https://www.lofter.com/ 登录后重试。");
    return data;
}
function fetchBook(book, offset, list) {
    if (book.kind === "post") return api("/oldapi/post/detail.api"+PRODUCT,"blogdomain=_blogid_"+book.blog+".lofter.com&postid="+book.id+"&needgetpoststat=1&supportposttypes=1&requestType=0");
    if (book.kind === "collection") return api("/v1.1/postCollection.api"+PRODUCT,"targetblogid="+book.blog+"&blogid="+book.blog+"&collectionid="+book.id+"&method="+(list ? "getCollectionSimple" : "getCollectionDetail")+"&offset="+(offset || 0)+"&limit=50&order=1");
    return api("/v2.0/blogHomePage.api"+PRODUCT,"targetblogid="+book.blog+"&returnData=1&checkpwd=1&needgetpoststat=1&method="+(list ? "getPostLists&supportposttypes=1%2C2%2C3%2C4%2C5%2C6&postdigestnew=1&limit=50&offset="+(offset || 0) : "getBlogInfoDetail"));
}
function postOf(item) { return item ? item.post || item.postView || (item.postData && item.postData.postView) || item : null; }
function readablePost(post) { return !!post && (Number(post.type) === 1 || Number(post.type) === 2); }
function paid(post) { return post.needPay === true || post.payViewPost === true || Number(post.payView) > 0 || Number(post.fansVipPost) > 0; }
function cover(item) {
    var images=item.firstImageUrl;
    if (typeof images === "string") { try { images=JSON.parse(images); } catch (e) { images=[]; } }
    var first=item.firstImage || (images && images[0]);
    if (first && typeof first === "object") first=first.raw || first.orign || "";
    // API collection covers can contain leading whitespace; keep only usable URLs.
    var candidates=[item.coverUrl,first,item.blogInfo && item.blogInfo.bigAvaImg,item.bigAvaImg];
    for (var i=0;i<candidates.length;i++) {
        var url=String(candidates[i] || "").trim().replace(/^\/\//,"https:");
        if (/^https?:\/\//i.test(url)) return url;
    }
    return "";
}
function postTitle(post) {
    var title=plain(post.title);
    if (title) return title;
    var doc=Html.parse(String(post.digest || post.content || "")), blocks=doc.select("h1, h2, h3, h4, h5, h6, p, li"), text="";
    for (var i=0;i<blocks.size();i++) {
        text=plain(blocks.get(i).text());
        if (text) break;
    }
    if (!text) text=plain(doc.text());
    if (!text) return "帖子 " + post.id;
    if (text.length<=60) return text;
    var end=59;
    if (/[\uD800-\uDBFF]/.test(text.charAt(end-1))) end--;
    return text.substring(0,end)+"…";
}
function cleanContent(html) {
    var doc=Html.parse(String(html || ""));
    doc.select("script, style, iframe, video, audio, object, embed").remove();
    return {html:doc.select("body").html(),text:doc.text()};
}

function attachedImages(images) {
    if (typeof images === "string") {
        try { images=JSON.parse(images); } catch (e) { return ""; }
    }
    if (!Array.isArray(images)) return "";
    var html="", seen={};
    for (var i=0;i<images.length;i++) {
        var item=images[i];
        if (!item) continue;
        var url=String(typeof item === "string" ? item : item.raw || item.orign || "").replace(/%7C.*/i,"");
        if (!/^https?:\/\//i.test(url) || seen[url]) continue;
        seen[url]=true;
        html+='<p><img src="'+esc(url)+'"></p>';
    }
    return html;
}
