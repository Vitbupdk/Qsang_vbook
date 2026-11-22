// config.js — Cau hinh cho extension uTruyen (utruyen.com).
//
// Site VN (truyen chu ngon tinh/convert, Next.js SSR day du cho danh sach
// + chi tiet + chuong, khong can dang nhap, khong Cloudflare challenge —
// kiem chung tu VM 2026-11-22: trang chu HTTP 200 ~218KB; chi tiet +
// chuong 200, chuong 1 truyen mau ~10.212 ky tu text).
// Khong co mirror nao duoc kiem chung song.
//
// LUU Y ve file lib: file nay duoc cac script khac tai len, nen KHONG
// duoc tai them file nao khac o day. Script nao dung helper nay phai tai
// truoc theo thu tu: file config.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.

var BASE_URL = "https://utruyen.com";

// Domain co the doi trong cai dat nguon (utruyen.com mac dinh).
try {
    if (typeof DOMAIN !== "undefined" && DOMAIN && String(DOMAIN).trim() !== "") {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

// Khong co mirror song nao duoc kiem chung.
var MIRROR_LIST = [];
