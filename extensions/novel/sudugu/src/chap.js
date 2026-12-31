load('config.js');

function execute(url) {
    url = normalizeUrl(url);
    var currentUrl = url;
    var chapterKeyMatch = url.match(/\/(\d+)\/(\d+)(?:-\d+)?\.html$/);
    var chapterKey = chapterKeyMatch ? "/" + chapterKeyMatch[1] + "/" + chapterKeyMatch[2] : "";
    var visited = {};
    var content = "";

    for (var page = 0; page < 30; page++) {
        if (visited[currentUrl]) break;
        visited[currentUrl] = true;

        var response = fetch(currentUrl);
        if (!response || !response.ok) {
            if (!content) return Response.error("Không thể tải nội dung chương");
            break;
        }

        var doc = response.html();
        var chapter = doc.select(".con").first();
        if (!chapter) {
            if (!content) return Response.error("Không tìm thấy nội dung chương");
            break;
        }

        chapter.select("script, style, iframe, ins, .ads, .ad").remove();
        var pageHtml = chapter.html() + "";
        if (pageHtml.trim()) {
            content += pageHtml;
        }

        var next = doc.select(".prenext a:contains(下一页)").first();
        var nextHref = next ? next.attr("href") + "" : "";
        if (!nextHref || (chapterKey && nextHref.indexOf(chapterKey + "-") < 0)) {
            break;
        }
        currentUrl = absoluteUrl(nextHref);
    }

    content = cleanHtml(content);
    if (!content) return Response.error("Nội dung trống");
    return Response.success(content);
}

// ✅ Hàm làm sạch HTML
function cleanHtml(htm) {
    if (!htm) return "";
    htm = htm.replace(/&nbsp;|&#160;/gi, " ");
    htm = htm.replace(/<!--(<br\s*\/?>)?[^>]*-->/gm, '');
    htm = htm.replace(/<p[^>]*>/gi, "");
    htm = htm.replace(/<\/p>/gi, "<br><br>");
    htm = htm.replace(/(<br\s*\/?>|\n)+/gi, "<br><br>");
    htm = htm.replace(/ap;ap;ldquo;ap;ap;hellip;ap;ap;hellip;ap;ap;rdquo;/g, "");
    return htm.replace(/^(?:\s*<br>)+|(?:<br>\s*)+$/gi, "").trim();
}
