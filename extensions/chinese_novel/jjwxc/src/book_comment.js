load("emoji.js");
load("config.js");

function execute(input, page) {
    if (getCommentsMode() === "off") return Response.success([], "");
    var match = /^novel:(\d+)$/.exec(String(input || ""));
    if (!match) return Response.error("Thiếu novelId của truyện.");
    var novelId = match[1];
    var currentPage = parseInt(page || "1", 10);
    if (!isFinite(currentPage) || currentPage < 1) currentPage = 1;

    // This is the work-level review feed used by JJWXC's novelreview page.
    // getCommentList with chapterId=0 still aggregates comments from chapters.
    var response = fetch("https://my.jjwxc.net/novelreview.php", {
        queries: {
            novelid: novelId,
            action: "getReviewList",
            "params[score]": "0",
            "params[page]": String(currentPage)
        },
        headers: { "Referer": "https://m.jjwxc.net/novelreview/index?novelid=" + novelId },
        timeout: 15000
    });
    if (!response || !response.ok) return Response.error("Không tải được bình luận tổng truyện.");
    var json;
    try { json = response.json(); } catch (e) { return Response.error("Dữ liệu bình luận truyện không hợp lệ."); }
    if (String(json.status) !== "200" || !json.data || !Array.isArray(json.data.list)) {
        return Response.error(String(json.message || "Không tải được bình luận tổng truyện."));
    }

    var rows = json.data.list;
    var comments = [];
    for (var i = 0; i < rows.length; i++) {
        var item = rows[i];
        if (String(item.novelid) !== novelId) return Response.error("Bình luận không thuộc truyện đang xem.");
        var description = [];
        var score = Number(item.score);
        if (score >= 1 && score <= 5) description.push(String(score) + "/5 ★");
        var time = item.change_time_str || item.lastchangedate || item.dateline;
        if (time) description.push(String(time));
        comments.push({
            name: String(item.nickname || "匿名") + authorBadge(item),
            avatar: String(item.user_cover || ""),
            content: jjEmoji(item.commentbody_filted || item.commentbody || ""),
            description: description.join(" · "),
            replies: []
        });
    }
    var maxPage = parseInt(json.data.maxpage, 10) || 0;
    return Response.success(comments, rows.length && currentPage < maxPage ? String(currentPage + 1) : "");
}
