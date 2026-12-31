load("auth.js");
load("chapter_title.js");
function execute(url) {
    var bookID = parseBookId(url);
    if (!bookID) return Response.error("Không xác định được novelId.");
    var api = "https://android.jjwxc.net/androidapi/chapterList?novelId=" + encodeURIComponent(bookID) + "&more=0&whole=1&versionCode=507";
    var tokenValue = jjToken();
    var json = requestChapterList(api, tokenValue);
    var chapters = chapterRows(json);
    if (!chapters && tokenValue) chapters = chapterRows(requestChapterList(api, ""));
    if (!chapters) {
        var mirror = "https://android.jjwxc.com/androidapi/chapterList?novelId=" + encodeURIComponent(bookID) + "&more=0&whole=1";
        chapters = chapterRows(requestChapterList(mirror, "", "526"));
    }
    if (!chapters) return Response.error(String(json && json.message || "Không tải được danh sách chương."));
    var data = [];
    var visibleIndex = 0;
    for (var i = 0; i < chapters.length; i++) {
        var item = chapters[i];
        if (!item) continue;
        if (String(item.chaptertype || "") === "1") {
            var sectionName = String(item.chaptername || item.chapterName || "").trim();
            if (sectionName) data.push({ name: sectionName, type: "section" });
            continue;
        }
        var chapterId = String(item.chapterid || item.chapterId || "").trim();
        var chapterName = normalizeChapterTitle(item.chaptername || item.chapterName);
        if (!chapterId || !chapterName) continue;
        visibleIndex++;
        var isVip = Number(item.isvip || item.isVip || 0) > 0;
        var isLocked = String(item.islock || "0") !== "0";
        var link = "https://app.jjwxc.org/androidapi/chapterContent?novelId=" + encodeURIComponent(bookID) + "&chapterId=" + encodeURIComponent(chapterId);
        var name = chapterName;
        if (!chapterTitlePrefix(chapterName) &&
            !(typeof CHAPTER_NUMBERING !== "undefined" && String(CHAPTER_NUMBERING) === "Chỉ tên chương")) {
            name = String(visibleIndex) + ". " + chapterName;
        }
        var point = Number(item.point || 0);
        if (isVip && isFinite(point) && point > 0) name += " · 💰 " + formatPoint(point) + "晋江币";
        if (isLocked && item.islockMessage) name += " " + String(item.islockMessage);
        data.push({ name: name, url: link, description: (typeof SHOW_TOC_INTRO !== "undefined" && String(SHOW_TOC_INTRO) === "true") ? String(item.chapterintro || "").trim() : "", pay: isVip, lock: isLocked, host: "https://app.jjwxc.org" });
    }
    return Response.success(data);
}

function formatPoint(value) {
    if (Math.floor(value) === value) return String(value);
    return String(value).replace(/0+$/, "").replace(/\.$/, "");
}

function chapterRows(json) {
    var body = json && (json.data || json);
    var rows = body && (body.chapterlist || body.chapterList);
    return Array.isArray(rows) && rows.length ? rows : null;
}

function requestChapterList(api, tokenValue, version) {
    var url = api;
    if (tokenValue) url += "&token=" + encodeURIComponent(tokenValue);
    var response = fetch(url, { headers: { "User-Agent": "okhttp/3.12.1", "versionCode": version || "507", "source": "android" } });
    if (!response || !response.ok) return null;
    try { return JSON.parse(String(response.text() || "")); } catch (e) { return null; }
}

function parseBookId(url) {
    var text = String(url || "");
    var match = /\/book2\/(\d+)/.exec(text) || /[?&]novelid=(\d+)/i.exec(text) || /[?&]novelId=(\d+)/.exec(text);
    return match ? match[1] : "";
}

