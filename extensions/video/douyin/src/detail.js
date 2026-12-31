load('shared.js');
function execute(url) {
    try {
        var item = dyReadItem(url);
        var seconds = Math.floor(Number(item.video.duration || 0) / 1000);
        var stats = item.stats || {};
        return Response.success({
            name: item.title || "Douyin " + item.id,
            author: String(item.author && item.author.nickname || "Douyin"),
            cover: dyCover(item.video),
            description: dyEscape(item.title),
            detail: "Thời lượng: " + Math.floor(seconds / 60) + ":" + (seconds % 60 < 10 ? "0" : "") + seconds % 60 + "<br>Bình luận: " + Number(stats.commentCount || 0) + "<br>Đạn mạc: " + Number(item.danmaku && item.danmaku.danmakuCnt || 0),
            url: dyUrl(url), type: "video", format: "short", locale: "zh-CN", ongoing: false,
            comments: [{ title: "Bình luận Douyin", input: dyUrl(url), script: "comment.js" }]
        });
    } catch (e) { return Response.error(String(e)); }
}
