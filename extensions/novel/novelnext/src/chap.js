load('config.js');
function execute(url) {
    var doc = novelDocument(url);
    if (!doc) return Response.error("Cannot load NovelNext chapter.");
    var content = doc.select("#chr-content, .chapter .chr-c").first();
    var heading = content.select("h4").first().text();
    content.select("noscript, script, iframe, div.ads-responsive, #pf-3033-1, h4, p:empty").remove();
    var first = content.select("p").first();
    if (heading && first.text() === heading) first.remove();
    content.select('[style]').forEach(function (e) {
        if (/font-size\s*:\s*0px\b/i.test(e.attr("style"))) e.remove();
    });
    if (!content.text().trim()) return Response.error("NovelNext chapter unavailable.");
    return Response.success(content.html());
}
