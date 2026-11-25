// page.js — phan trang muc luc chuong qua API metaData.totalPage.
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
    var pageSize = 50;

    var res = mtFetchJson(API_BASE + "/api/v1/story/" + storyId + "/chapter?size=" + pageSize + "&page=0&sort=asc");
    if (!res.ok) return Response.error(res.error);

    var payload = res.data || {};
    var list = (payload.data instanceof Array) ? payload.data : [];
    if (list.length === 0) {
        return Response.error("Truyện chưa có chương nào hoặc không tải được mục lục: " + url);
    }

    var meta = payload.metaData || {};
    var actualSize = (typeof meta.size === "number" && meta.size > 0) ? meta.size : pageSize;
    var totalPage = (typeof meta.totalPage === "number" && meta.totalPage > 0) ? meta.totalPage : 1;

    var pages = [];
    var i = 0;
    for (i = 0; i < totalPage; i++) {
        pages.push(bookBase + "?toc_page=" + i + "&toc_size=" + actualSize);
    }
    return Response.success(pages);
}
