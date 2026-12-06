// config.js — cau hinh goc cua extension Project Gutenberg.
//
// BASE_URL mac dinh la domain chinh; nguoi dung doi domain trong cai dat
// (config DOMAIN trong plugin.json) thi gia tri do se override qua bien
// DOMAIN do app inject. Phep override nam trong try/catch: neu app khong
// inject bien do thi BASE_URL mac dinh van dung duoc.
//
// Site: gutenberg.org — thu vien sach cong cong (public domain), doc mien
// phi, khong can dang nhap, khong co Cloudflare (kiem chung live
// 2026-12-05: trang chu + tim kiem + chi tiet + ban text deu tra HTTP 200
// voi UA trinh duyet thuong). Du lieu lay qua scrape HTML + ban text
// .txt.utf-8 cua tung sach (xem file helper.js).
//
// LUU Y: file nay duoc nap boi cac script khac, nen KHONG duoc nap them
// file nao khac o day. Script nao can pacing thi tu nap file rate-limit.js
// o dau file cua chinh no; script nao can lay phan tu dau tien an toan thi
// nap file safe-first.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://www.gutenberg.org";

try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

// Tach chuoi mirror cach nhau bang dau phau (hoac mang co san) thanh mang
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

// Danh sach mirror mac dinh (khop voi config MIRRORS trong plugin.json).
// Gutenberg khong co mirror chinh thuc; de rong — nguoi dung tu them neu can.
var MIRROR_LIST = [];

try {
    if (MIRRORS) {
        var injected = parseMirrorList(MIRRORS);
        if (injected.length > 0) MIRROR_LIST = injected;
    }
} catch (e) {
}

// Ma sach Gutenberg tu URL dang /ebooks/<so> (chap nhan ca URL ban text
// /ebooks/<so>.txt.utf-8 va URL co fragment #c<so> cua muc luc).
function gutenbergId(url) {
    var m = String(url || "").match(/\/ebooks\/(\d+)/);
    return m ? m[1] : "";
}

// URL ban text (UTF-8, plain text) cua mot sach — nguon noi dung chuong.
function txtUrl(id) {
    return BASE_URL + "/ebooks/" + id + ".txt.utf-8";
}
