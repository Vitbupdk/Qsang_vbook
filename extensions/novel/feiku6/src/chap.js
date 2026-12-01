// chap.js — noi dung chuong tu HTML SSR /read/{burl}/{id}.html.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var res = fkFetchHtml(url, siteOrigin() + "/");
    if (!res.ok) return Response.error(res.error);
    var doc = res.doc;

    var wrap = fkFirst(doc.select("#artWrap"));
    if (!wrap) wrap = fkFirst(doc.select("#TextContent"));
    if (!wrap) {
        return Response.error("Không tìm thấy vùng nội dung chương (#artWrap/#TextContent): " + url);
    }

    wrap.select("script, style, ins, iframe").remove();
    var cleaned = cleanHtml(wrap.html());
    var plain = cleanText(stripTags(cleaned));
    if (!cleaned || plain.length < 5) {
        return Response.error("Nội dung chương rỗng sau làm sạch: " + url);
    }

    var h1 = fkFirst(doc.select("#mlfy_main_text h1, h1"));
    var title = h1 ? cleanText(h1.text()) : "";
    return Response.success(cleaned, title);
}
