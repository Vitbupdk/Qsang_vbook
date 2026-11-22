// page.js — Phan trang muc luc uTruyen (utruyen.com).
//
// Muc luc 50 chuong/trang, phan trang bang ?page=N tren URL chi tiet
// (kiem chung live 2026-11-22: truyen 54 chuong co 2 trang — trang 1
// chuong 1-50, trang 2 chuong 51-54; badge "Trang 1/2"). So trang lon
// nhat doc tu badge "Trang 1/N" hoac link ?page=N tren trang chi tiet.
// Tra ve danh sach URL tuyet doi cua tat ca cac trang muc luc.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    var detailUrl = normalizeUrl(url).split("#")[0].split("?")[0].replace(/\/+$/, "");
    if (!detailUrl) return Response.error("Link truyện không hợp lệ.");

    var r = fetchUPage(detailUrl);
    if (r.error) return Response.error(r.error);

    var maxPage = 1;
    var raw = String(r.rawHtml || "");
    var bm = raw.match(/Trang\s*\d+\/(\d+)/);
    if (bm) {
        var bn = parseInt(bm[1], 10);
        if (bn > maxPage) maxPage = bn;
    }
    var links = r.doc.select("a[href*='page=']");
    for (var i = 0; i < links.size(); i++) {
        var href = String(links.get(i).attr("href") || "");
        if (href.indexOf("/truyen/") === -1) continue;
        var m = href.match(/[?&]page=(\d+)/);
        if (m) {
            var n = parseInt(m[1], 10);
            if (n > maxPage) maxPage = n;
        }
    }

    var pages = [];
    for (var p = 1; p <= maxPage; p++) {
        pages.push(detailUrl + "?page=" + p);
    }
    return Response.success(pages);
}
