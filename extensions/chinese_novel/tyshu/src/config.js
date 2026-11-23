// config.js — Cau hinh cho extension TianYa ShuKu (tyshu.cc).
//
// Site truyen chu tieng Trung (thienya thu kho), SSR tinh day du cho
// danh sach + chi tiet + chuong, khong can dang nhap (kiem chung tu VM
// 2026-11-23: trang chu 200 ~88KB; truyen mau /ys/12118/ 200, muc luc
// 85 chuong; chuong 1 doc du that ~3.694 ky tu text, 0 ky tu PUA,
// khong dau hieu VIP/login). Anh duyet build 16:54 23/11 (task 255);
// site co dieu khoan cam phan mem tu dong cao thu (task 222) — extension
// chi doc tung chuong theo yeu cau nguoi dung nhu trinh duyet, chi noi
// dung FREE, khong bypass VIP/login/mua hang.
//
// Rieng tim kiem: /e/search/ bi Cloudflare chan tu VM (GET tra 403
// "Attention Required!", POST treo) — search.js chay qua WebView form
// cua site (mau bixiange), can muse-main kiem chung qua device test.
// Khong co mirror nao duoc kiem chung song.
//
// LUU Y ve file lib: file nay duoc cac script khac tai len, nen KHONG
// duoc tai them file nao khac o day. Script nao dung helper nay phai tai
// truoc theo thu tu: file config.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.

var BASE_URL = "https://www.tyshu.cc";

// Domain co the doi trong cai dat nguon (www.tyshu.cc mac dinh).
try {
    if (typeof DOMAIN !== "undefined" && DOMAIN && String(DOMAIN).trim() !== "") {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

// Khong co mirror song nao duoc kiem chung.
var MIRROR_LIST = [];

// 15 the loai o menu chinh (kiem chung 2026-11-23 tu trang chu).
var CATEGORIES = [
    ["影视原著", "ys"], ["武侠小说", "wuxia"], ["言情小说", "yq"],
    ["网络小说", "xuanhuan"], ["都市文学", "dushi"], ["中国文学", "xdwx"],
    ["外国名著", "waiguo"], ["科幻小说", "kehuan"], ["侦探推理", "zttl"],
    ["恐怖灵异", "kbly"], ["儿童文学", "etwx"], ["人物传记", "rwzj"],
    ["官场小说", "guanchang"], ["古典小说", "gudian"], ["国学经典", "guoxue"]
];
