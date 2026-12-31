load("config.js");
function execute(url) {
    var res = fetch(absoluteUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var content = res.html().select(".story-content article").first();
    if (!content) return Response.error("Không tìm thấy nội dung chương");
    content.select("script, style, iframe, ins, .ads, .adsbygoogle, #chapter-content-adu").remove();
    var html = content.html();
    if (!html || !content.text().trim()) return Response.error("Nội dung chương trống");
    html = html.replace(/(^|>)([^<]*)(?=<|$)/g, function(all, prefix, text) { return prefix + cleanVietnameseChapText(text); });
    return Response.success(html);
}

function cleanVietnameseChapText(value) {
    if (typeof value !== "string") return value;
    var text = value;
    var letters = "A-Za-zÀ-ỹĐđ";
    var lowerLetters = "a-zà-ỹđ";
    var dot = new RegExp("([" + lowerLetters + "])\\.([" + lowerLetters + "])", "g");
    var slash = new RegExp("([" + letters + "])\\s*[/_-]+\\s*([" + letters + "])", "g");
    for (var i = 0; i < 6; i++) {
        text = text.replace(dot, "$1$2").replace(slash, "$1$2");
    }
    return text
        .replace(/\bgiếc\b/gi, "giết")
        .replace(/\bchếc\b/gi, "chết")
        .replace(/[ \t]+([,.!?;:])/g, "$1")
        .replace(/([.!?])([A-ZÀ-ỸĐ])/g, "$1 $2")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/(?:\s*<br\s*\/?\>\s*){3,}/gi, "<br><br>")
        .replace(/^(?:\s*<br\s*\/?\>\s*)+|(?:\s*<br\s*\/?\>\s*)+$/gi, "")
        .trim();
}

