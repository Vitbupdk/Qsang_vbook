load('config.js');
function execute(url) {
    var doc = fanDocument(url, ".chapter-content");
    if (!doc) return Response.error("Không tải được nội dung chương từ FanMTL.");

    doc.select("script").remove();
    doc.select("iframe").remove();
    doc.select("noscript").remove();
    doc.select("style").remove();
    doc.select("div[align=center]").remove();
    doc.select(".ads, .recommends, .chapternav, .guide-message").remove();

    var content = doc.select(".chapter-content").html();
    if (content) {
        content = content
            .replace(/<p>\s*<\/p>/gi, '')
            .replace(/<p>\s*Feilu[^<]*VIP coupons!\s*<\/p>\s*<p>\s*to rush immediately\(Event Period:[^<]*\)\s*<\/p>/gi, '')
            .replace(/<p>\s*Feilu[\s\S]*?<\/p>/gi, '');
    }
    if (!content.trim()) return Response.error("Chương FanMTL không có nội dung.");
    return Response.success(content);
}

