function readerCommentRequest(path, params, post) {
    var token = getReviewToken();
    if (!token) throw new Error("Không lấy được phiên khách Qimao.");
    var headers = reviewHeaders(token);
    var options = { method: post ? "POST" : "GET", headers: headers, timeout: 10000 };
    var url = REVIEW_API_HOST + path;
    signParams(params);
    if (post) {
        headers["Content-Type"] = "application/x-www-form-urlencoded";
        options.body = queryString(params);
    } else url += "?" + queryString(params);
    var response = fetch(url, options);
    if (!response || !response.ok) throw new Error("Không tải được bình luận Qimao.");
    var json = response.json();
    if (!json || !json.data || (json.code != null && String(json.code) !== "0" && String(json.code) !== "200")) throw new Error("Dữ liệu bình luận không hợp lệ.");
    return json.data;
}

function readerCommentPage(input, page) {
    var params = { book_id: input.bookId, chapter_id: input.chapterId, hot: "0" };
    var kind = input.kind === "paragraph" ? "paragraph" : "chapter-comment";
    if (input.kind === "paragraph") {
        params.paragraph_id = input.paragraphId;
        params.check_cmt_id = "";
    }
    var more = !!page && page !== "1";
    if (more) params.next_id = String(page);
    else {
        params.exposed_ids = "";
        params.need_common = "0";
        if (kind === "chapter-comment") params.extra = "";
    }
    var data = readerCommentRequest("/api/v2/" + kind + (more ? "/more" : "/first"), params, !more);
    var hot = data.hot_zone || {};
    var time = data.time_zone || {};
    if (more ? data.comment_list !== null && !Array.isArray(data.comment_list) : !data.hot_zone && !data.time_zone) throw new Error("Thiếu danh sách bình luận.");
    var rows = more ? data.comment_list || [] : (hot.comment_list || []).concat(time.comment_list || []);
    var seen = {};
    rows = rows.filter(function (item) {
        var key = "$" + (item.comment_id || item.id || JSON.stringify(item));
        if (seen[key]) return false;
        seen[key] = true;
        return true;
    });
    return { list: rows, next_id: more ? data.next_id : time.next_id || data.next_id || "" };
}

function readerCommentTag(kind, bookId, chapterId, paragraphId, count) {
    var input = JSON.stringify({ kind: kind, bookId: bookId, chapterId: chapterId, paragraphId: paragraphId });
    return '<comment count="' + count + '" input="' + input.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" script="comment.js"></comment>';
}

function addReaderComments(raw, bookId, chapterId, md5) {
    if (getCommentsMode() === "off") return raw;
    // Hash the original lines, before trimming or converting line breaks to HTML.
    if (md5) try {
        var data = readerCommentRequest("/api/v1/paragraph/bubbles", { book_id: bookId,
            chapters: JSON.stringify([{ chapter_id: chapterId, chapter_md5: md5 }]) }, true);
        var chapters = data.chapters || [];
        var marks = {};
        for (var i = 0; i < chapters.length; i++) {
            if (String(chapters[i].chapter_id) !== chapterId) continue;
            (chapters[i].bubbles || []).forEach(function (mark) {
                if (/^[0-9a-f]{8}$/.test(String(mark.p)) && Number(mark.c) > 0) marks[mark.p] = Math.floor(Number(mark.c));
            });
        }
        raw = String(raw).split("\n").map(function (line) {
            var pid = CryptoJS.MD5(line).toString().slice(0, 8);
            return line + (marks[pid] ? readerCommentTag("paragraph", bookId, chapterId, pid, marks[pid]) : "");
        }).join("\n");
    } catch (e) {}
    try {
        var chapter = readerCommentRequest("/api/v2/chapter-comment/first", { book_id: bookId, chapter_id: chapterId,
            hot: "0", exposed_ids: "", need_common: "0", extra: "" }, true);
        var count = Number((chapter.time_zone || {}).comment_count || (chapter.hot_zone || {}).comment_count || 0);
        if (count > 0) raw += "\n\nBình luận chương" + readerCommentTag("chapter", bookId, chapterId, "", Math.floor(count));
    } catch (e2) {}
    return raw;
}
