load("config.js");

function execute(url) {

    var bookID = parseBookId(url);
    if (!bookID) return Response.error("Không xác định được novelId.");

    var json = requestDetail(bookID);

    if (!json) return Response.error("Không tải được thông tin truyện từ app API.");

    var doc = json;
    if (doc.data && (doc.data.novelName || doc.data.novelId)) doc = toPlainJson(doc.data);
    else if (doc.result && (doc.result.novelName || doc.result.novelId)) doc = toPlainJson(doc.result);
    else doc = toPlainJson(doc);

    if (!doc || !(doc.novelName || doc.novelname)) return Response.error("Không tải được thông tin truyện từ app API.");

    var name       = doc.novelName || doc.novelname || "";
    var author     = doc.authorName || doc.authorname || "";
    var tags       = doc.novelTags || doc.tags || "";
    var category   = doc.novelClass || doc.novelclass || "";
    var mainview   = doc.mainview || "";
    var wordCount  = formatWordCount(doc.novelSizeformat || doc.novelSize || "");
    var chapterCount = doc.novelChapterCount || doc.maxChapterId || "";
    var coverImg   = normalizeCover(doc.novelCover || doc.cover || doc.originalCover || doc.localImg || "", bookID);
    var renewChapterName = doc.renewChapterName || doc.renewChaptername || "";
    var renewDate  = doc.renewDate || doc.chapterdateNewest || "";
    var score      = doc.novelReviewScore || "";
    var commentCount = doc.comment_count || "";
    var favorited  = doc.novelbefavoritedcountformat || doc.novelbefavoritedcount || "";

    // Description
    var description = buildDescription(doc);

    // Detail HTML
    var detailLines = [];
    if (author)           detailLines.push("作者：" + author);
    if (category)         detailLines.push("文章类型：" + category);
    if (tags)             detailLines.push("内容标签：" + tags);
    if (mainview)         detailLines.push("主视角：" + mainview);
    if (wordCount)        detailLines.push("全文字数：" + wordCount);
    if (chapterCount)     detailLines.push("章节数：" + chapterCount);
    if (favorited)        detailLines.push("收藏数：" + favorited);
    if (score)            detailLines.push("评分：" + score);
    if (commentCount)     detailLines.push("评论数：" + commentCount);
    if (renewChapterName) detailLines.push("最新更新：" + renewChapterName);
    if (renewDate)        detailLines.push("更新时间：" + renewDate);

    if (doc.authorId || doc.authorid) detailLines.push("作者ID：" + String(doc.authorId || doc.authorid));
    if (typeof SHOW_EXTRA_INFO === "undefined" || String(SHOW_EXTRA_INFO) !== "false") {
        var extra = requestExtraInfo(bookID);
        if (extra) {
            if (extra.novelreview) detailLines.push("作品评价：" + String(extra.novelreview));
            if (extra.ranking) detailLines.push("排名：" + String(extra.ranking));
            if (extra.nutrition_novel) detailLines.push("营养液：" + String(extra.nutrition_novel));
            var leave = extra.novelLeave;
            if (leave && leave.leaveContent) {
                var notice = [leave.leaveContent, leave.leaveDateBack, leave.leaveDate, leave.leaveIntro].filter(function (value) { return !!value; });
                description = "【请假条】<br>" + notice.join("<br>") + "<br><br>" + description;
            }
        }
        if (doc.novelStyle || doc.novelstyle) detailLines.push("风格：" + String(doc.novelStyle || doc.novelstyle));
    }

    var genres = buildGenres(doc);

    var output = {
        type: "novel",
        format: "novel",
        name: name,
        cover: coverImg,
        author: author,
        description: description,
        detail: detailLines.join("<br>"),
        ongoing: String(doc.novelStep || doc.novelstep || "") !== "2",
        host: "https://www.jjwxc.net/"
    };

    if (getCommentsMode() !== "off") {
        output.comment = {
            title: "章节评论",
            input: "novel:" + bookID,
            script: "comment.js"
        };
        output.comments = [
            {
                title: "作品评论",
                input: "novel:" + bookID,
                script: "book_comment.js"
            }
        ];
    }

    if (genres.length) output.genres = genres;

    var authorId = doc.authorId || doc.authorid;
    if (authorId) {
        output.suggests = [{
            title: "作者其他作品",
            input: String(authorId) + ":" + bookID,
            script: "author.js"
        }];
    }

    return Response.success(output);
}


// ── Helpers ──────────────────────────────────────────────────────────────────

function buildHeaders() {
    return {
        headers: {
            "Referer": "http://android.jjwxc.net/?v=486",
            "Origin": "http://android.jjwxc.net",
            "User-Agent": "Mozilla/5.0 (Linux; Android 16; Pixel 9 Pro Build/TP1A.251005.002.B2; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/134.0.6998.109 Mobile Safari/537.36/JINJIANG-Android/486(Pixel9Pro;Scale/3.5;isHarmonyOS/false)",
            "X-Requested-With": "com.jjwxc.reader",
            "source": "android",
            "versionCode": "486",
            "Version-Code": "486"
        }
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

function buildDescription(doc) {
    var blocks = [];
    var introShort = doc.novelIntroShort || doc.novelintroshort || "";
    var intro = normalizeHtml(doc.novelIntro || "");
    var protagonist = cleanRoleLine(doc.protagonist, "主角");
    var costar = cleanRoleLine(doc.costar, "配角");
    var others = cleanRoleLine(doc.other, "其它");

    if (introShort) blocks.push("一句话简介：" + introShort);
    if (intro) blocks.push(intro);
    if (protagonist) blocks.push(protagonist);
    if (costar) blocks.push(costar);
    if (others) blocks.push(others);

    return blocks.join("<br><br>");
}

function cleanRoleLine(value, fallbackLabel) {
    var text = normalizeHtml(String(value || "").trim());
    if (!text) return "";

    var separatorIndex = text.indexOf("：");
    var label = fallbackLabel || "";
    var content = text;
    if (separatorIndex !== -1) {
        label = String(text.slice(0, separatorIndex)).trim();
        content = String(text.slice(separatorIndex + 1)).trim();
    }

    var parts = splitValues(content, /[，,]/);
    while (parts.length && /^\d+$/.test(parts[parts.length - 1])) {
        parts.pop();
    }
    if (!parts.length) return "";
    if (!label) return parts.join("，");
    return label + "：" + parts.join("，");
}

function formatWordCount(value) {
    if (!value) return "";
    if (/[字万亿]/.test(value)) return value;
    return value + "字";
}

function normalizeCover(url, bookID) {
    var text = String(url || "").trim();
    if (!text || /(?:postimg|bmp|alicdn)\./i.test(text)) {
        return "https://i9-static.jjwxc.net/novelimage.php?novelid=" + encodeURIComponent(bookID);
    }
    if (/^https?:\/\//i.test(text)) return text;
    if (text.indexOf("//") === 0) return "https:" + text;
    return "https://i9-static.jjwxc.net/novelimage.php?novelid=" + encodeURIComponent(bookID);
}

function normalizeHtml(html) {
    return String(html || "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/<br\s*\/?>/gi, "<br>")
        .replace(/(<br>\s*){3,}/gi, "<br><br>")
        .trim();
}

function splitValues(text, separator) {
    var value = String(text || "").trim();
    if (!value) return [];
    return value.split(separator || /[，,]/)
        .map(function (item) { return String(item || "").trim(); })
        .filter(function (item) { return !!item; });
}

function parseBookId(url) {
    var text = String(url || "");
    var m1 = /\/book2\/(\d+)/.exec(text);
    if (m1) return m1[1];
    var m2 = /[?&]novelid=(\d+)/i.exec(text);
    if (m2) return m2[1];
    var m3 = /[?&]novelId=(\d+)/.exec(text);
    if (m3) return m3[1];
    return "";
}

function buildGenres(doc) {
    var genres = [];
    var seen = {};
    addGenreValues(genres, seen, doc.novelClass, "-");
    addGenreValues(genres, seen, doc.novelTags, /[，,]/);
    addGenreItem(genres, seen, doc.mainview);
    return genres;
}

function addGenreValues(out, seen, text, separator) {
    var values = splitValues(text, separator);
    for (var i = 0; i < values.length; i++) addGenreItem(out, seen, values[i]);
}

function addGenreItem(out, seen, title) {
    var text = String(title || "").trim();
    if (!text) return;
    var key = text.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    out.push({ title: text, input: text, script: "search.js" });
}

function requestDetail(bookID) {
    var endpoints = [
        "https://app-cdn.jjwxc.net/androidapi/novelbasicinfo?novelId=",
        "https://android.jjwxc.com/androidapi/novelbasicinfo?novelId=",
        "https://app.jjwxc.org/androidapi/novelbasicinfo?novelId="
    ];
    for (var i = 0; i < endpoints.length; i++) {
        var json = parseJsonResponse(fetch(endpoints[i] + encodeURIComponent(bookID), buildHeaders()));
        var book = json && (json.data || json.result || json);
        if (book && (book.novelName || book.novelname)) return json;
    }
    return null;
}

function requestExtraInfo(bookID) {
    try {
        var response = fetch("https://app.jjwxc.org/androidapi/getnovelOtherInfo", {
            queries: { novelId: bookID, type: "novelbasicinfo", versionCode: "163" },
            headers: { "User-Agent": "Mozilla/5.0 JINJIANG-Android", "versiontype": "reading" },
            timeout: 10000
        });
        return parseJsonResponse(response);
    } catch (e) {
        return null;
    }
}
