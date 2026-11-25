// book.js — danh sach truyen theo tab/the loai (0-based page phia API).
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    query = query || "collection:NEW";
    var pageNum = parseInt(page || "1", 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    var pageSize = 20;
    var pageZero = pageNum - 1;

    var url = mtBuildListUrl(query, pageZero, pageSize);
    var res = mtFetchJson(url);
    if (!res.ok) return Response.error(res.error);

    var parsed = mtParseStoryList(res.data, pageNum, pageSize);
    return Response.success(parsed.items, parsed.next);
}
