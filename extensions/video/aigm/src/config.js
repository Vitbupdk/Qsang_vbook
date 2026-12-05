// config.js — cau hinh goc cua extension Gimy (aigm.tv).
//
// Nguon: Gimy爱劇迷 https://aigm.tv — kho phim mien phi, khong can dang
// nhap: phim bo/le, hoat hinh,综艺, phim cac nuoc (Luc, Han, My, Nhat,
// Thai, Dai Loan, Hong Kong) voi phu de tieng Trung; nhieu tuyen phat
// (doi tuyen khi mot tuyen cham). Trang chi tiet/phat:
//   https://aigm.tv/play/<id 11 ky tu> (vi du MUI3Jvs2zgT)
//   tap phim: ?ep=<mua>-<tap> (vi du ?ep=1-6 la mua 1 tap 6).
// Anh bia: cdn2.picsu.pics/upload/vod/<ngay>-<n>/<hash>.jpg.
//
// Khao sat that 05/12/2026: trang chu va 2 trang /play/ doc duoc qua
// trinh thu thap (tieu de, trang thai cap nhat, ngay cap nhat, dien vien,
// gioi thieu deu co that); site dung Cloudflare nen moi fetch truc tiep
// tu IP may chu deu tra 403 — tren dien thoai, fetch cua app (hoac vong
// qua trinh duyet cua app trong file fetch-helpers.js) moi la duong di
// that. Vi vay cac endpoint tim kiem/chuyen muc chua xac minh duoc tu VM
// (xem ghi chu trong file search.js va genre.js): device test (R2.5)
// phai xac nhan truoc khi merge.
//
// Mirror: gimytv.io / gimytv.st la giao dien maccms khac (/voddetail2/),
// KHONG phai mirror drop-in cua aigm.tv nen MIRROR_LIST mac dinh rong.
// Nguoi dung doi domain trong cai dat (config DOMAIN trong plugin.json)
// thi gia tri do se override qua bien DOMAIN duoc app inject. CONFIG_URL
// (neu co trong plugin.json) override sau cung. Ca hai phep override deu
// nam trong try/catch: neu app khong inject bien do thi BASE_URL mac dinh
// van dung duoc.
//
// Luu y nap file: file nay duoc nap boi cac script khac, nen KHONG duoc
// nap them file nao khac o day.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://aigm.tv";

try {
    if (DOMAIN) {
        BASE_URL = DOMAIN;
    }
} catch (e) {
}

try {
    if (CONFIG_URL) {
        BASE_URL = CONFIG_URL;
    }
} catch (e) {
}

// Tach chuoi mirror cach nhau bang dau phay (hoac mang co san) thanh mang
// cac base URL sach (bo khoang trang va dau "/" cuoi).
function parseMirrorList(value) {
    var list = [];
    var parts = [];
    var i = 0;
    if (typeof value === "string") {
        parts = value.split(",");
        for (i = 0; i < parts.length; i++) {
            var u = parts[i].replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (u) list.push(u);
        }
        return list;
    }
    if (value instanceof Array) {
        for (i = 0; i < value.length; i++) {
            var v = String(value[i]).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (v) list.push(v);
        }
        return list;
    }
    return list;
}

// Danh sach mirror mac dinh: rong (chua co mirror drop-in da xac minh).
var MIRROR_LIST = [];

try {
    if (MIRRORS) {
        var injected = parseMirrorList(MIRRORS);
        if (injected.length > 0) MIRROR_LIST = injected;
    }
} catch (e) {
}

// BASE_URL khong bao gio nam trong danh sach mirror (tranh thu lap chinh no).
(function () {
    var kept = [];
    var k = 0;
    for (k = 0; k < MIRROR_LIST.length; k++) {
        if (MIRROR_LIST[k] !== BASE_URL) kept.push(MIRROR_LIST[k]);
    }
    MIRROR_LIST = kept;
})();
