// toc.js — muc luc cac tap cua mot phim tren aigm.tv (/play/<id>).
// Tap nam ngay tren trang /play/ duoi dang link ?ep=<mua>-<tap>.
// Neu trang /play/ khong liet ke tap (giao dien render bang JS), duong
// vong: doc con so "更新至N集 / 全N集" tren chinh trang do roi suy ra
// link tap ?ep=1-1..1-N — cac link nay la URL that site phuc vu theo mau
// ?ep= da xac minh, khong phai du lieu gia.
// Nap: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).replace(/\/+$/, "");
    // Bo query ?ep= neu app dua URL tap: muc luc luon doc tu trang goc.
    var base = url.split("?")[0].split("#")[0];
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(base, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được danh sách tập: " + base);

    var eps = parseEpisodes(doc, base);
    if (eps.length > 0) {
        var chapters = [];
        var i = 0;
        for (i = 0; i < eps.length; i++) {
            chapters.push({
                name: "Tập " + eps[i].ep,
                url: eps[i].url,
                description: "",
                lock: false,
                pay: false
            });
        }
        return Response.success(chapters);
    }

    // Duong vong: suy ra tap tu con so cap nhat cua chinh site.
    var info = parseDetailDoc(doc, base);
    if (info.latest > 0) {
        var list = [];
        var n = 0;
        for (n = 1; n <= info.latest; n++) {
            list.push({
                name: "Tập " + n,
                url: base + "?ep=1-" + n,
                description: "",
                lock: false,
                pay: false
            });
        }
        return Response.success(list);
    }

    // Phim le / 1 tap: chinh trang /play/ la tap duy nhat.
    return Response.success([{
        name: "Tập Full",
        url: base,
        description: "",
        lock: false,
        pay: false
    }]);
}
