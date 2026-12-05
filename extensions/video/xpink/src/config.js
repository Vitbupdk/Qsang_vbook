// config.js — cau hinh goc cua extension Xpink Video.
//
// Nguon: trang bang xep hang https://xpink-video.com (khong can dang nhap).
// Moi bang la mot trang HTML tinh: trang chu / la bang 24 gio, cac bang
// /ranking/rising/ (tang nhanh), /ranking/3days/ (3 ngay), /ranking/week/
// (tuan), /ranking/month/ (thang). Moi trang co 60 video-that trong the
// div.video-card: link mp4 video.twimg.com, anh bia pbs.twimg.com, id bai
// dang X trong thuoc tinh alt. Du lieu day du hon nam trong script JSON
// ranking-first-page (rank, post, thumbnail, video, duration ms, views,
// saveCount) — search.js doc JSON truoc, DOM sau.
// Site khong co trang chi tiet rieng cho tung video, khong co API tim kiem:
// link muc trong danh sach la URL tong hop /v/<post>?v=<mp4 da encode>
// do search.js tu tao de detail/toc/chap/track truyen thang link phat,
// khong can goi lai site (theo mau ?v= cua 2048ai).
// Trang /ranking/rising/ va /videos/ doi khi tra ve trang kiem tra chong
// bot (tieu de "One moment, please...") thay vi danh sach — search.js co
// duong vong qua trinh duyet cua app khi gap trang nay.
//
// BASE_URL mac dinh la domain chinh; nguoi dung doi domain trong cai dat
// (config DOMAIN trong plugin.json) thi gia tri do se override qua bien
// DOMAIN duoc app inject. CONFIG_URL (neu co trong plugin.json) override
// sau cung. Ca hai phep override deu nam trong try/catch: neu app khong
// inject bien do thi BASE_URL mac dinh van dung duoc.
//
// MIRRORS: site nay khong co mirror drop-in nen MIRROR_LIST mac dinh rong.
// Neu app inject MIRRORS thi van ton trong danh sach do.
// Luu y nap file: file nay duoc nap boi cac script khac, nen KHONG duoc
// nap them file nao khac o day.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://xpink-video.com";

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

// Danh sach mirror mac dinh: rong (khong co mirror drop-in cho site nay).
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
