load("auth.js");
load('crypto.js');
load('decode.js');
load('config.js');
load('chapter_title.js');

function execute(url) {
    var identity = getChapterIdentity(url);
    if (!identity.novelId || !identity.chapterId) {
        return Response.error("Thiếu novelId hoặc chapterId của chương.");
    }

    var tokenValue = jjToken();
    var api = "https://app.jjwxc.org/androidapi/chapterContent?versionCode=381" +
        "&novelId=" + encodeURIComponent(identity.novelId) +
        "&chapterId=" + encodeURIComponent(identity.chapterId);
    if (tokenValue) api += "&token=" + encodeURIComponent(tokenValue);
    var response = fetch(api, {
        headers: {
            "User-Agent": "Mozilla/5.0 JINJIANG-Android",
            "versiontype": "reading"
        }
    });
    if (!response || !response.ok) return Response.error("Không thể tải chương JJWXC.");

    try {
        var raw = String(response.text() || "");
        var accesskey = response.header("accesskey");
        var keyString = response.header("keystring");
        if (!/"content"/.test(raw) && accesskey && keyString) {
            raw = decode(String(accesskey), String(keyString), raw);
        }
        var json = JSON.parse(raw);
        if (String(json.code) === "1004") return jjLoginError(!!tokenValue);
        if (json.code && String(json.code) !== "0" && String(json.code) !== "200") {
            return Response.error(String(json.message || "Không có quyền đọc chương này."));
        }
        if (json.data && typeof json.data.content === "string") {
            var nested = json.data;
            nested.encryptField = nested.encryptField || json.encryptField;
            json = nested;
        }
        var content = String(json.content || "");
        var sayField = json.sayBodyV2 ? "sayBodyV2" : "sayBody";
        var sayBody = String(json[sayField] || "");
        var fields = json.encryptField || [];
        if (fields.indexOf("content") !== -1 || String(json.isvip || "0") === "1") {
            content = decryptContent(content);
        }
        if (sayBody && fields.indexOf(sayField) !== -1) sayBody = decryptContent(sayBody);
        content = content.replace(/^\ufeff/, "").replace(/^\u0000+/, "");
        if (!content.trim()) return Response.error(String(json.message || "Thiếu dữ liệu chương."));
        var title = normalizeChapterTitle(json.chapterName || json.chaptername);
        content = addParagraphComments(content, identity, tokenValue);
        content = removeOpeningChapterTitle(content, title);
        return Response.success(cleanContent(content, json.chapterIntro || "", sayBody), title);
    } catch (e) {
        return Response.error("Không giải mã được dữ liệu chương JJWXC.");
    }
}

function removeOpeningChapterTitle(content, title) {
    if (!title) return content;
    var opening = content.replace(/^(?:\s|<br\s*\/?>)*/i, "");
    var block = /^<(p|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/i.exec(opening);
    var first = block ? block[2] : opening.split(/<br\s*\/?>|\r\n?|\n/i, 1)[0];
    if (/<(?:img|picture|svg|audio|video|p|h[1-6]|br)\b/i.test(first)) return content;
    var line = normalizeChapterTitle(String(Html.parse(first).text())).replace(/\s+/g, " ").toLowerCase();
    var expected = title.replace(/\s+/g, " ").toLowerCase();
    var linePrefix = chapterTitlePrefix(line);
    var expectedPrefix = chapterTitlePrefix(expected);
    var name = expectedPrefix ? expected.slice(expectedPrefix[0].length) : expected;
    // Compare the name alone when at least one side has no chapter number.
    if (line !== expected &&
        (!name || (linePrefix && expectedPrefix) ||
            (linePrefix ? line.slice(linePrefix[0].length) : line) !== name)) return content;
    var rest = opening.slice(block ? block[0].length : first.length)
        .replace(/^(?:\s|<comment\b[^>]*><\/comment>|<br\s*\/?>)*/i, "");
    return rest ? rest : content;
}

function getQueryParam(url, name) {
    var match = new RegExp("[?&]" + name + "=([^&]+)").exec(String(url || ""));
    return match ? decodeURIComponent(match[1]) : "";
}

function getChapterIdentity(url) {
    return {
        novelId: getQueryParam(url, "novelId"),
        chapterId: getQueryParam(url, "chapterId")
    };
}

// ================= CLEAN CONTENT =================
function cleanContent(content, intro, sayBody) {

    content = content.trim();

if (intro && intro.trim() && (typeof SHOW_CHAPTER_INTRO === "undefined" || String(SHOW_CHAPTER_INTRO) !== "false")) {

    intro = String(intro)
        .replace(/^\ufeff/, "")
        .replace(/^\u0000+/, "")
        .trim();

    content =
        "内容提要：\n\n" +
        intro +
        "\n\n••••••••••\n\n" +
        content;
}

 if (sayBody !== undefined && sayBody !== null && (typeof SHOW_AUTHOR_NOTE === "undefined" || String(SHOW_AUTHOR_NOTE) !== "false")) {

    sayBody = cleanAuthorThanks(sayBody);

    if (sayBody) {

        content +=
            "\n\n\n—— 作者有话说 ——\n\n" +
            sayBody;
    }
}

    content = content.replace(
        /##为营造更好的评论环境[\s\S]+|获取正文失败[\s\S]+|◎\s+?◎|◎undefined◎/g,
        ""
    );

    return content
        .replace(/\r\n/g,"\n")
        .replace(/\n{3,}/g,"\n\n")
        .replace(/\n/g,"<br>")
        .replace(/【/g,"[")
        .replace(/】/g,"]");
}

function readCounts(response) {
    if (!response || !response.ok) return null;
    try {
        var json = response.json();
        return String(json.code) === "200" && json.data ? json : null;
    } catch (e) { return null; }
}

function addParagraphComments(content, identity, tokenValue) {
    if (getCommentsMode() === "off") return content;
    try {
        var json = readCounts(fetch("https://android.jjwxc.com/app.jjwxc/android/reading/comment/getNovelParagraphCommentNum", {
            queries: { versionCode: "526", novelid: identity.novelId, chapterid: identity.chapterId },
            headers: jjSignedHeaders({ versionCode: "526", source: "android", versiontype: "reading" }, tokenValue),
            timeout: 8000
        }));
        if (!json) return content;
        var counts = {};
        var rows = json.data;
        var key;
        if (Array.isArray(rows)) {
            for (var i = 0; i < rows.length; i++) {
                counts[String(rows[i].paragraph_id)] = parseInt(rows[i].comment_total, 10) || 0;
            }
        } else {
            for (key in rows) {
                if (Object.prototype.hasOwnProperty.call(rows, key)) {
                    counts[key] = parseInt(rows[key] && typeof rows[key] === "object" ? rows[key].comment_total : rows[key], 10) || 0;
                }
            }
        }
        // JJWXC's onebook.paragraph.comment.js numbers nonblank, BR-separated
        // body paragraphs from 1. Intro and author notes are not body paragraphs.
        var parts = content.split(/(<br\s*\/?>|\r\n|\r|\n)/i);
        var paragraphId = 0;
        for (var j = 0; j < parts.length; j += 2) {
            if (!String(Html.parse(parts[j]).text()).replace(/\s/g, "")) continue;
            paragraphId++;
            var count = counts[String(paragraphId)] || 0;
            if (count <= 0) continue;
            parts[j] += '<comment count="' + count + '" input="?novelId=' +
                encodeURIComponent(identity.novelId) + '&amp;chapterId=' +
                encodeURIComponent(identity.chapterId) + '&amp;paragraph_id=' +
                paragraphId + '" script="comment.js"></comment>';
        }
        return parts.join("");
    } catch (e) {
        // Optional comment metadata must not prevent reading the chapter.
        return content;
    }
}

function cleanAuthorThanks(sayBody) {
    var lines = String(sayBody).replace(/<br\s*\/?>/gi, "\n").replace(/\r\n?/g, "\n").split("\n");
    var kept = [];
    var inThanks = false;
    var gift = /地雷|手榴弹|火箭炮|深水鱼雷|浅水炸弹|月票|霸王票|营养液|月石/;
    for (var i = 0; i < lines.length; i++) {
        var text = String(Html.parse(lines[i]).text()).replace(/^[\s\ufeff]+|\s+$/g, "");
        if (/^(?:非常)?(?:感谢|谢谢|蟹蟹|投出|投喂|灌溉|读者|地雷感谢)/.test(text) && gift.test(text)) {
            inThanks = true;
            continue;
        }
        if (inThanks && /^(?:非常)?感谢大家对我的支持[，,！!。\s]*我会继续努力的[！!。~～\s]*$/.test(text)) {
            inThanks = false;
            continue;
        }
        // Gift lists can continue on separate lines without repeating their heading.
        if (inThanks && (!text || /\d+\s*(?:个|枚|颗|瓶)[;；，,。~～\s]*$/.test(text))) continue;
        if (text) inThanks = false;
        kept.push(lines[i]);
    }
    return kept.join("\n").trim();
}
