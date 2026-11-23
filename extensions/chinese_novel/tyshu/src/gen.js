// gen.js — Danh sach truyen theo URL trang the loai (tab trang chu /
// the loai). Trang the loai cua tyshu.cc la 1 trang duy nhat khong phan
// trang (kiem chung 2026-11-23: /ys/ tra 820 link truyen, khong link
// phan trang) — tra toan bo danh sach, token trang ke luon rong.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url, page) {
    if (!url) return Response.success([], "");

    var r = fetchTyDoc(normalizeUrl(url));
    if (r.error) return Response.error(r.error);

    var data = parseBookList(r.doc);
    return Response.success(data, "");
}
