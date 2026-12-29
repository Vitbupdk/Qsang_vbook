// config.js — Cau hinh cho extension TruyenTV (tvtruyen2.com).
//
// Site VN (truyen chu, cap nhat lien tuc), SSR day du, khong can dang
// nhap, khong Cloudflare challenge. Site hay doi domain: tu 29/12/2026
// www.tvtruyen1.com redirect ve https://www.tvtruyen2.com (kiem chung
// live 4/4 trang chu/the loai/chi tiet/chuong HTTP 200); truoc do
// .space/.cc/.vip 301 ve .com. Mac dinh dung www.tvtruyen2.com.
//
// LUU Y ve file lib: file nay duoc cac script khac tai len, nen KHONG
// duoc tai them file nao khac o day. Script nao dung helper nay phai tai
// truoc theo thu tu: file config.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.

var BASE_URL = "https://www.tvtruyen2.com";

// Domain co the doi trong cai dat nguon (www.tvtruyen2.com mac dinh).
try {
    if (typeof DOMAIN !== "undefined" && DOMAIN && String(DOMAIN).trim() !== "") {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

// Mirror du phong (domain cu redirect ve www.tvtruyen2.com).
var MIRROR_LIST = [
    "https://www.tvtruyen1.com",
    "https://www.tvtruyen.space",
    "https://www.tvtruyen.cc",
    "https://www.tvtruyen.vip"
];
