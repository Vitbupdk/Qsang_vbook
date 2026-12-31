load('config.js');
function execute(input, page) {
    try {
        var params = JSON.parse(String(input || "{}"));
        if (params.room) {
            if (page && page !== "1") return Response.success([], "");
            var messages = liveHistory(params.room).reverse().map(function (item) {
                return {
                    name: item.name, avatar: item.avatar, content: commentText(item.content),
                    description: item.timeline ? item.timeline + " UTC+8" : ""
                };
            });
            return Response.success(messages, "");
        }
        page = String(page || "1");
        if (!/^\d+$/.test(String(params.aid || "")) || (params.sort !== 0 && params.sort !== 2) || !/^[1-9]\d*$/.test(page)) {
            return Response.error("Bộ lọc hoặc trang bình luận không hợp lệ.");
        }
        requireLogin();
        var data = requestJson("/x/v2/reply?type=1&oid=" + params.aid + "&sort=" + params.sort + "&pn=" + page + "&ps=20");
        var roots = data.replies || [];
        var items = [], seen = {};
        function add(reply, pinned) {
            if (!reply) return;
            var id = String(reply.rpid_str || reply.rpid || "");
            if (id && seen[id]) return;
            if (id) seen[id] = true;
            var item = commentItem(reply, 0);
            if (pinned) item.description = "置顶 · " + item.description;
            items.push(item);
        }
        if (page === "1") {
            var top = data.top || {};
            add(top.upper, true);
            add(top.admin, true);
            add(top.vote, true);
        }
        roots.forEach(function (reply) { add(reply, false); });
        var paging = data.page || {};
        var next = roots.length && Number(paging.size) > 0 && Number(page) * Number(paging.size) < Number(paging.count) ? String(Number(page) + 1) : "";
        return Response.success(items, next);
    } catch (e) { return errorResponse(e); }
}

function commentText(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r\n?/g, "\n").replace(/\n/g, "<br>");
}

function commentItem(reply, depth) {
    var member = reply.member || {};
    var content = reply.content || {};
    var info = [];
    var date = new Date(Number(reply.ctime) * 1000);
    if (reply.ctime && isFinite(date.getTime())) info.push(date.toISOString().replace("T", " ").slice(0, 16) + " UTC");
    info.push(String(reply.like || 0) + " 赞");
    if (Number(reply.rcount) > 0) info.push(reply.rcount + " 条回复");
    var text = String(content.message || "");
    if (content.pictures && content.pictures.length) text += "\n[" + content.pictures.length + " 张图片]";
    return {
        name: String(member.uname || "匿名用户"),
        avatar: absoluteUrl(member.avatar),
        content: commentText(text),
        description: info.join(" · "),
        replies: depth < 2 ? (reply.replies || []).map(function (child) { return commentItem(child, depth + 1); }) : []
    };
}
