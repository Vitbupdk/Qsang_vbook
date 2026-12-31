load("config.js");
function execute(url) {
    var loaded = fetchDocument(url);
    if (loaded.error) return Response.error(loaded.error);
    var content = loaded.doc.select("#nr1");
    content.select("script, #bn-0, div:empty").remove();
    var title = loaded.doc.select("#nr_title").text().trim();
    // #nr1 also wraps the site's footer, report form and recommendations.
    var html = String(content.html()).split(/<span>半夏小說，快樂很多<\/span>|<div id="bn-1">|<div class="outbt">/)[0];
    var lines = html.split("<br>");
    if (title && Html.parse(lines[0]).text().trim() === title) lines.shift();
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length) {
        var last = lines[lines.length - 1].trim();
        if (last && last !== "Tips:看好看得小說，就來呀~") break;
        lines.pop();
    }
    if (!lines.length) return Response.error("Không tìm thấy nội dung chương Xbanxia.");
    return Response.success(lines.join("<br>").trim(), title);
}
