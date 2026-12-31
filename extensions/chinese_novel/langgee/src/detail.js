load('config.js');

function execute(url) {
    var bookId = getQuery(url, "book_id");
    var source = getQuery(url, "source");
    var tab = getQuery(url, "tab") || "小说";
    if (!bookId || !source) return Response.error("Liên kết truyện không hợp lệ");

    var variable = encodeURIComponent(JSON.stringify({ custom: "" }));
    var path = "/detail?book_id=" + encodeURIComponent(bookId)
        + "&source=" + encodeURIComponent(source)
        + "&tab=" + encodeURIComponent(tab)
        + "&variable=" + variable;
    var json = parseApi(apiRequest(path, "POST", { html: "" }));
    if (!json || json.code !== 0 || !json.data) {
        return Response.error(errorMessage(json, "Không thể tải thông tin truyện"));
    }

    var item = json.data;
    var detail = [];
    var displaySource = String(item.source || source);
    if (displaySource) detail.push("📚 Nguồn: " + displaySource);
    if (item.alias_name && item.alias_name !== item.book_name) detail.push("📕 Tên khác: " + item.alias_name);
    if (item.tab) detail.push("🗂 Phân loại: " + item.tab);
    if (item.status) detail.push("📖 Trạng thái: " + item.status);
    if (item.word_number) detail.push("📝 Số chữ: " + item.word_number);
    if (item.score) detail.push("⭐ Điểm: " + item.score);
    if (item.read_count) detail.push("👁 Đang đọc: " + item.read_count);
    if (item.read_count_all) detail.push("📊 Lượt đọc: " + item.read_count_all);
    var roles = formatDetailValue(item.role || item.roles);
    if (roles) detail.push("👥 Nhân vật: " + roles);
    if (item.book_tts) detail.push("🎵 Giọng đọc: " + formatDetailValue(item.book_tts));
    if (item.book_review) detail.push("💬 Đánh giá: " + formatDetailValue(item.book_review));
    if (item.last_chapter_title) detail.push("🧭 Chương mới: " + item.last_chapter_title);
    if (item.last_chapter_update_time) detail.push("🕒 Cập nhật: " + item.last_chapter_update_time);
    var genres = buildDetailGenres(item, displaySource.replace(/^(svip_|vip_)/, ""));
    var output = {
        name: item.book_name || "",
        cover: item.thumb_url || "",
        author: item.author || "",
        description: String(item.abstract || "").replace(/\r?\n/g, "<br>"),
        detail: detail.join("<br>"),
        url: makeDetailLink({
            book_id: bookId,
            source: item.source || source,
            tab: item.tab || tab
        }),
        host: BASE_URL,
        type: "chinese_novel",
        format: "novel",
        locale: "zh_CN",
        ongoing: !/完结|全本|已完结/.test(String(item.status || ""))
    };
    if (genres.length) output.genres = genres;
    if (output.author) {
        output.suggests = [{
            title: "Cùng tác giả: " + output.author,
            input: output.author,
            script: "search.js"
        }];
    }
    var commentSource = String(item.source || source).replace(/^(?:svip_|vip_)/, "");
    if (commentsEnabled() && (commentSource === "番茄" || commentSource === "七猫")) {
        output.comments = [{
            title: "Bình luận truyện (Fanqie/Qimao)",
            input: BASE_URL + "/vbook/comments?book_id=" + encodeURIComponent(bookId)
                + "&source=" + encodeURIComponent(item.source || source),
            script: "comment.js"
        }];
    }
    return Response.success(output);
}

function buildDetailGenres(item, source) {
    var values = [];
    var seen = {};
    addGenreValue(values, seen, item.category);
    addGenreValue(values, seen, item.category_name);
    addGenreValue(values, seen, item.tags);
    addGenreValue(values, seen, item.tag);
    addGenreValue(values, seen, item.keywords);
    return values.map(function(title) {
        return {
            title: title,
            input: makeGenreInput(source, title),
            script: "search.js"
        };
    });
}

function addGenreValue(values, seen, value) {
    if (!value) return;
    if (Object.prototype.toString.call(value) === "[object Array]") {
        value.forEach(function(item) {
            addGenreValue(values, seen, typeof item === "string" ? item : item.title || item.name || item.tag_name);
        });
        return;
    }
    if (typeof value === "object") {
        addGenreValue(values, seen, value.title || value.name || value.tag_name || value.tag || value.value);
        return;
    }
    String(value).split(/[，,、|\/\s·・;；]+/).forEach(function(title) {
        title = title.replace(/^\s+|\s+$/g, "");
        if (!title || isDetailMetadata(title) || seen[title]) return;
        seen[title] = true;
        values.push(title);
    });
}

function isDetailMetadata(value) {
    return /^(?:连载|连载中|完结|已完结|全本)$/.test(value)
        || /^\d+(?:\.\d+)?万?字$/.test(value);
}

function formatDetailValue(value) {
    if (!value) return "";
    if (Object.prototype.toString.call(value) === "[object Array]") {
        return value.map(function(item) { return formatDetailValue(item); })
            .filter(function(item) { return !!item; }).join(" · ");
    }
    if (typeof value === "object") {
        return formatDetailValue(value.title || value.name || value.value || value.role);
    }
    return String(value).replace(/^\s+|\s+$/g, "");
}
