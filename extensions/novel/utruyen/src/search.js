// search.js — Tim kiem: GET /tim-kiem?q=<tu khoa> (kiem chung
// 2026-11-22: "anh trai" tra 30 the truyen khop). HTML mau khong thay
// link phan trang — van thu &page=N cho trang >1 va chi tra token
// trang ke khi thay link page lon hon (detectNextPageToken).
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(key, page) {
    if (!key) return Response.success([], "");
    if (!page) page = "1";

    var encodedKey = encodeURIComponent(key);
    var searchUrl = BASE_URL + "/tim-kiem?q=" + encodedKey;
    if (page !== "1") searchUrl += "&page=" + page;

    var r = fetchUPage(searchUrl);
    if (r.error) return Response.error(r.error);

    var data = collectStoryCards(r.doc);
    if (data.length === 0) return Response.success([], "");

    var next = detectNextPageToken(r.doc, page);
    return Response.success(data, next);
}
