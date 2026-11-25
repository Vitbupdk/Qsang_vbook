// toc.js — danh sach chuong theo tung trang cua page.js (sort=asc, dung so chuong).
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var storyId = mtExtractStoryId(url);
    if (!storyId) {
        return Response.error("Không xác định được mã truyện từ URL: " + url);
    }

    var bookBase = mtExtractBookBaseUrl(url);
    var pageZero = parseInt(mtExtractQueryParam(url, "toc_page") || "0", 10);
    if (isNaN(pageZero) || pageZero < 0) pageZero = 0;
    var pageSize = parseInt(mtExtractQueryParam(url, "toc_size") || "50", 10);
    if (isNaN(pageSize) || pageSize < 1) pageSize = 50;

    var apiUrl = API_BASE + "/api/v1/story/" + storyId + "/chapter?size=" + pageSize + "&page=" + pageZero + "&sort=asc";
    var res = mtFetchJson(apiUrl);
    if (!res.ok) return Response.error(res.error);

    var rawList = (res.data && res.data.data instanceof Array) ? res.data.data : [];
    var chapters = [];
    var seen = {};
    var i = 0;
    for (i = 0; i < rawList.length; i++) {
        var ch = rawList[i];
        if (!ch || ch.chapter === undefined || ch.chapter === null) continue;
        var num = String(ch.chapter);
        if (seen[num]) continue;
        seen[num] = true;

        var locked = mtIsLocked(ch);
        var paid = (typeof ch.price === "number" && ch.price > 0);
        // Luon tao URL theo SO CHUONG (/chuong-{chapter}), khong dung id chuong.
        var chapUrl = bookBase + "/chuong-" + num + (locked ? "?locked=1" : "");

        chapters.push({
            name: mtFormatChapterName(ch),
            url: chapUrl,
            description: "",
            lock: locked,
            pay: paid
        });
    }

    if (chapters.length === 0) {
        return Response.error("Không đọc được mục lục chương của truyện: " + url);
    }
    return Response.success(chapters);
}
