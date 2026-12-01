// search.js — tim kiem truyen tren mottruyen.app qua API collection=SEARCH.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    query = cleanText(query || "");
    var pageNum = parseInt(page || "1", 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    var pageSize = 20;
    var pageZero = pageNum - 1;

    var input = query;
    if (input.indexOf("collection:") !== 0 && input.indexOf("category:") !== 0) {
        input = query.replace(/[^0-9a-zA-Z\u00C0-\u1EF9\s]/g, " ");
        input = cleanText(input);
    }

    var url = mtBuildListUrl(input, pageZero, pageSize);
    var res = mtFetchJson(url);
    if (!res.ok) return Response.error(res.error);

    var parsed = mtParseStoryList(res.data, pageNum, pageSize);
    return Response.success(parsed.items, parsed.next);
}
