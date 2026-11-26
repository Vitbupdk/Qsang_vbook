// book.js — danh sach truyen theo bang xep hang (/api/book/getRanking) hoac muc SSR trang chu.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(url, page) {
    var pageNum = parseInt(page || "1", 10);
    if (!isNaN(pageNum) && pageNum > 1) {
        return Response.success([], "");
    }

    var input = cleanText(url || "section:热门推荐");
    if (input.indexOf("rank:") === 0) {
        var r = fkFetchRanking(input.slice(5));
        if (!r.ok) return Response.error(r.error);
        return Response.success(r.items, "");
    }

    var sectionName = "热门推荐";
    if (input.indexOf("section:") === 0) {
        sectionName = cleanText(input.slice(8)) || "热门推荐";
    }

    var pageRes = fkFetchHtml(siteOrigin() + "/", siteOrigin() + "/");
    if (!pageRes.ok) return Response.error(pageRes.error);

    var items = fkParseHomeSection(pageRes.doc, sectionName);
    if (items.length === 0) {
        return Response.error("Không tìm thấy truyện ở mục \"" + sectionName + "\" (site có thể đã đổi giao diện).");
    }
    return Response.success(items, "");
}
