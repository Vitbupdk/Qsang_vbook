load("crypto.js");
load("auth.js");
load("emoji.js");
load("config.js");

function execute(input, page) {

    var mode = getCommentsMode();
    if (mode === "off") return Response.success([], "");

    var novelId = parseNovelId(input);
    if (!novelId) return Response.success([]);
    var chapterMatch = /[?&]chapterId=(\d+)/i.exec(String(input || ""));
    var chapterId = chapterMatch ? chapterMatch[1] : "";
    var paragraphMatch = /[?&]paragraph_id=(\d+)/.exec(String(input || ""));
    var paragraphId = paragraphMatch ? paragraphMatch[1] : "";
    if (chapterId && (!paragraphId || Number(paragraphId) < 1)) {
        return Response.error("Hãy tải lại chương để xem bình luận đúng từng đoạn.");
    }

    var currentPage = parseInt(page || "1", 10);
    if (!isFinite(currentPage) || currentPage < 1) currentPage = 1;

    var pageSize = 20;
    var offset = (currentPage - 1) * pageSize;

    var tokenValue = jjToken();
    if (chapterId && /^android:/.test(page)) offset = parseInt(String(page).slice(8), 10) || 0;
    var url = "https://android.jjwxc.com/app.jjwxc/android/reading/comment/getCommentList?versionCode=526&novelId=" +
        encodeURIComponent(novelId) + "&limit=" + pageSize + "&offset=" + offset;
    // paragraphId returns the entire chapter. The API expects paragraph_id.
    if (chapterId) url += "&chapterId=" + chapterId + "&paragraph_id=" + paragraphId;
    else url += "&commentSort=0";
    var json = parseJsonResponse(fetch(url, buildReadingHeaders("526", tokenValue)));
    if (json && String(json.code) === "1004") return jjLoginError(!!tokenValue);
    if (!validComments(json)) return Response.error(String(json && json.message || "无法加载评论。"));
    var data = json && json.data ? json.data : null;
    var rows = toPlainArray(data ? data.commentList : null);
    var total = data ? (parseInt(data.commentTotal || "0", 10) || 0) : 0;

    var comments = [];

    for (var i = 0; i < rows.length; i++) {

        var item = toPlainJson(rows[i] || {});
        if (!item) continue;
        if (chapterId && (String(item.paragraph_id) !== paragraphId ||
            String(item.chapterId) !== chapterId || String(item.novelId) !== novelId)) {
            return Response.error("Nguồn trả bình luận không khớp đoạn đang đọc.");
        }

        if (!chapterId && String(item.novelId) !== novelId) continue;
        var author = pickFirst(item.commentAuthor, item.commentauthor, item.authorName, "匿名");
        var content = cleanText(pickFirst(item.commentBody, item.commentbody));
        var meta = [];
        if (!chapterId && Number(item.chapterId) > 0) meta.push("第" + item.chapterId + "章");
        var time = commentTime(item);
        var likes = item.agreenum_str || item.agreenum;
        if (time) meta.push(time);
        if (likes && likes !== "0") meta.push("赞 " + likes);

        var replyRows = toPlainArray(item.replyAll);
        if (!replyRows.length) replyRows = toPlainArray(item.reply);
        var replies = [];
        for (var j = 0; j < replyRows.length; j++) {
            if (mode !== "full" && replies.length >= 20) break;
            var reply = toPlainJson(replyRows[j] || {});
            if (!reply) continue;

            var replyMeta = [];
            var replyTime = commentTime(reply);
            var replyLikes = reply.agreenum_str || reply.agreenum;
            if (replyTime) replyMeta.push(replyTime);
            if (replyLikes && replyLikes !== "0") replyMeta.push("赞 " + replyLikes);

            replies.push({
                name: pickFirst(reply.replyAuthor, reply.commentauthor, reply.authorName, "匿名") + authorBadge(reply),
                avatar: pickFirst(reply.userCover, reply.avatar),
                content: cleanText(pickFirst(reply.replyBody, reply.commentbody)),
                description: replyMeta.join(" · "),
                replies: []
            });
        }

        comments.push({
            name: author + authorBadge(item),
            avatar: pickFirst(item.userCover, item.avatar),
            content: content,
            description: meta.join(" · "),
            replies: replies
        });
    }

    var more = total > 0 ? offset + rows.length < total : rows.length === pageSize;
    var next = "";
    if (comments.length && more) {
        next = chapterId ? "android:" + (offset + rows.length) : String(currentPage + 1);
    }
    return Response.success(comments, next);
}


// ── Helpers ──────────────────────────────────────────────────────────────────

function commentTime(item) {
    var text = pickFirst(item.replyDateOrigin, item.replyDate, item.commentDateOrigin, item.commentDate, item.commentdate);
    if (text) return text;
    var seconds = Number(item.comment_date_time);
    if (!isFinite(seconds) || seconds <= 0) return "";
    var date = new Date(seconds * 1000);
    if (isNaN(date.getTime())) return "";
    return date.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

function validComments(json) {
    return json && json.data && Array.isArray(json.data.commentList) &&
        (!json.code || String(json.code) === "200" || String(json.code) === "0");
}

function buildReadingHeaders(version, tokenValue) {
    return {
        headers: jjSignedHeaders({
            "Referer": "https://android.jjwxc.net/?v=" + version,
            "Origin": "http://android.jjwxc.net",
            "User-Agent": "Mozilla/5.0 (Linux; Android 16; Pixel 9 Pro Build/TP1A.251005.002.B2; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/134.0.6998.109 Mobile Safari/537.36/JINJIANG-Android/" + version + "(Pixel9Pro;Scale/3.5;isHarmonyOS/false)",
            "X-Requested-With": "com.jjwxc.reader",
            "source": "android",
            "versionCode": version,
            "Version-Code": version,
            "cacheShowed": "false",
            "versiontype": "reading",
            "VERSIONTYPE": "reading"
        }, tokenValue)
    };
}

function parseJsonResponse(response) {
    if (!response || !response.ok) return null;
    try {
        return toPlainJson(JSON.parse(String(response.text() || "")));
    } catch (e) {
        return null;
    }
}

function toPlainJson(input) {
    try {
        return JSON.parse(JSON.stringify(input));
    } catch (e) {
        return input;
    }
}

function toPlainArray(input) {
    if (!input) return [];
    if (Array.isArray(input)) return input;
    var out = [];
    if (typeof input.size === "function" && typeof input.get === "function") {
        var size = Number(input.size()) || 0;
        for (var i = 0; i < size; i++) out.push(input.get(i));
        return out;
    }
    if (typeof input.length === "number") {
        for (var j = 0; j < input.length; j++) {
            out.push(typeof input.get === "function" ? input.get(j) : input[j]);
        }
        return out;
    }
    return out;
}

function pickFirst() {
    for (var i = 0; i < arguments.length; i++) {
        var value = arguments[i];
        if (value === null || value === undefined) continue;
        var text = String(value).trim();
        if (text) return text;
    }
    return "";
}

function parseNovelId(input) {
    var text = String(input || "").trim();
    if (!text) return "";
    if (text.indexOf("novel:") === 0) return text.slice(6);
    if (/^\d+$/.test(text)) return text;
    var m1 = /\/book2\/(\d+)/.exec(text);
    if (m1) return m1[1];
    var m2 = /[?&]novelid=(\d+)/i.exec(text);
    if (m2) return m2[1];
    return "";
}

function cleanText(text) {
    return jjEmoji(text)
        .replace(/\r\n/g, "<br>")
        .replace(/\n/g, "<br>")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/(<br>\s*){3,}/g, "<br><br>")
        .trim();
}
