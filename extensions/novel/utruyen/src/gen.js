// gen.js — Danh sach truyen theo URL archive (tab trang chu / the loai /
// suggest). The truyen: a.group.block (42 the/trang, kiem chung
// 2026-11-22 o /the-loai/co-dai: 1929 truyen, phan trang ?page=N).
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url, page) {
    if (!url) return Response.success([], "");
    if (!page) page = "1";

    var fetchUrl = buildListPageUrl(normalizeUrl(url), page);
    var r = fetchUPage(fetchUrl);
    if (r.error) return Response.error(r.error);

    var data = collectStoryCards(r.doc);
    if (data.length === 0) return Response.success([], "");

    var next = detectNextPageToken(r.doc, page);
    return Response.success(data, next);
}
