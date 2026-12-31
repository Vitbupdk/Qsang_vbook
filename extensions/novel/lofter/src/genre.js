load("config.js");
load("web.js");
function execute() {
    try {
        var doc=siteDoc(BASE_URL+"explore/?type=tag&tag="+encodeURIComponent("摄影"));
        var anchors=doc.select('a[href*="explore"]'), result=[], seen={};
        for (var i=0;i<anchors.size();i++) {
            var href=anchors.get(i).attr("href"), tag=param(href,"tag");
            if (param(href,"type") !== "tag" || !tag || seen[tag]) continue;
            seen[tag]=true;
            // Use the original tag, not a translated/navigation label such as 标签达人.
            result.push({title:tag,input:BASE_URL+"explore/?type=tag&tag="+encodeURIComponent(tag),script:"explore.js",type:"explore"});
        }
        if (!result.length) return Response.error("LOFTER 未返回分类，请检查登录状态后重试。");
        return Response.success(result);
    } catch (e) { return Response.error(String(e.message || e)); }
}
