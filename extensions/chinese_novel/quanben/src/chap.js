load('config.js');
function chapterTitle(text) {
    // The heading uses Arabic digits even when the first paragraph spells out the number.
    return text.replace(/\s+/g, "").replace(/（/g, "(").replace(/）/g, ")")
        .replace(/^第([零〇一二三四五六七八九十百千]+)章/, function (_, number) {
            var units = { "十": 10, "百": 100, "千": 1000 };
            var sum = 0, part = 0;
            for (var i = 0; i < number.length; i++) {
                var ch = number.charAt(i);
                if (units[ch]) {
                    sum += (part || 1) * units[ch];
                    part = 0;
                } else {
                    part = part * 10 + "零一二三四五六七八九".indexOf(ch === "〇" ? "零" : ch);
                }
            }
            return "第" + (sum + part) + "章";
        });
}

function execute(url) {
    var response = fetch(normalizeUrl(url));
    if (!response.ok) return Response.error("HTTP " + response.status);
    var doc = response.html();
    if (doc.select("#detail a[onclick]").size()) return Response.error("Chương này yêu cầu tải phần mở rộng trên trang nguồn.");
    var content = doc.select("#content");
    content.select("#ad, #loading, script, style, ins").remove();
    var title = doc.select("h1").text().trim();
    var first = content.select("p").first();
    if (title && first && chapterTitle(first.text()) === chapterTitle(title)) first.remove();
    var text = content.text().trim();
    if (!text || text === "文章内容不存在，或已被删除") return Response.error("Không tìm thấy nội dung chương.");
    return Response.success(content.html().replace(/<!--PAGE \d+-->/g, "").trim());
}
