// helper.js — ham dung chung cua extension 2048 AI.
//
// Nguon: API JSON cong khai https://mdaiapi.2346dv1m.work/api/v1 (khao sat
// 2026-11-22, doi host 2026-11-30 — TG-158; host cu madouai.xyz/api/v1 chi
// tra trang SPA, khong tra JSON):
//   danh sach:  /api/v1/videos?categoryId=<id>&page=N&size=20
//               -> {code, message, data: {items, total, page, size, totalPages}}
//   tim kiem:   /api/v1/videos/search?q=<tu>&page=N&size=20 (cung shape)
//   chi tiet:   /api/v1/videos/<id> (kem header X-Visitor-Id) — TREO tu VM
//               truoc 30/11 (noi duoc, khong tra byte nao, thu 4 lan); het
//               treo tren host API moi (TG-158 muc 10: tra JSON sau 0,97s).
//               Van giu cache-first + timeout 8 giay de du phong, co the
//               chay tu dien thoai (IP khac). Vi vay detail/toc/chap uu tien
//               doc cache localStorage do search.js ghi truoc, chi goi API
//               chi tiet khi cache trong (co timeout 8 giay).
//   anh: coverUrl tuong doi "image/...", "spf/...", "spc/..." -> qua
//         proxy /api/v1/image/proxy?path=<encoded> tren API_BASE_URL;
//         "/api/v1/image/proxy?..." -> ghep API_BASE_URL; tuyet doi giu
//         nguyen. Link /media/... ghep BASE_URL.
//   phat: videoUrl tuong doi .m3u8 -> proxy /api/v1/m3u8/proxy?path=<encoded>
//         tren API_BASE_URL (xem track.js); .mp4 giu nguyen. Playlist HLS
//         AES-128, segment co auth_key het han theo thoi gian -> resolve
//         luc bam Play.
//
// PHAM VI NOI DUNG (Anh chot 23/11 16:46, task 254 — mo lai het tru 1 muc):
//   v1/v2 chi giu 4 muc phim truong (9, 6, 10, 2). v3 mo lai 19 muc video
//   (1, 4, 7, 8, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27,
//   28) — tong 23 muc video. Kiem chung live 23/11: tung muc tra dung
//   video cua muc do (categoryId khop, tong so xem bao cao task 254).
//   KHONG mo: 11 清纯少女 (da tat tren he thong, enabled=false — mo id 13
//   cung ten con hoat dong), 29 成人短剧 video (enabled=false), va TOAN BO
//   mat bai dang (khong goi /api/v1/posts): 12 换妻达人 Anh chot loai bo
//   16:46 23/11; 3 交友闲谈 + 26 每日吃瓜 la bai dang anh/chu (postType
//   image_text), khong co luong HLS de phat trong extension video — ket
//   luan + phuong an xem bao cao task 254, khong build mu. Mọi list/search
//   deu LOC ket qua ve 23 muc video duoc phep.
//
// File nay duoc nap boi cac script khac, KHONG nap them file nao o day.
// Script phai nap file config.js, file rate-limit.js truoc file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

// 23 categoryId video duoc phep (Anh chot 23/11 16:46, task 254).
// KHONG co trong danh sach nay (co y, khong phai sot):
//   11 清纯少女 — enabled=false tren he thong (mo id 13 thay the),
//   29 成人短剧 — enabled=false tren he thong,
//   3 交友闲谈, 12 换妻达人, 26 每日吃瓜 — muc bai dang (type post),
//   khong phai video; 12 la muc Anh chot loai bo 23/11, dung mo lai.
var ALLOWED_CATS = {
    1: true, 2: true, 4: true, 6: true, 7: true, 8: true, 9: true,
    10: true, 13: true, 14: true, 15: true, 16: true, 17: true,
    18: true, 19: true, 20: true, 21: true, 22: true, 23: true,
    24: true, 25: true, 27: true, 28: true
};

// Ten hien thi tieng Viet cua 23 muc video (khop home.js / genre.js).
var CAT_NAMES = {
    1: "Tự Quay Nội Địa (Mới)",
    2: "AV - Phụ Đề Trung",
    4: "Thám Hoa Đại Thần",
    6: "Ma Đậu AI Gốc",
    7: "91 Đại Thần",
    8: "AV - Không Che",
    9: "Ma Đậu Truyền Thông",
    10: "Ma Đậu x Tính Ba",
    13: "Thiếu Nữ Thanh Thuần",
    14: "BDSM Nặng Đô",
    15: "Livestream Trực Tiếp",
    16: "Hotgirl Streamer",
    17: "Mị Hắc",
    18: "Thiếu Nữ Bạch Hổ",
    19: "Scandal Hóng Biến",
    20: "Quay Lén Crack",
    21: "Tương Phản Dâm Đãng",
    22: "Em Gái Non Bạch Hổ",
    23: "Gia Đình",
    24: "Quý Cô Ngoại Tình",
    25: "Sáng Tạo 18+ Mạng",
    27: "Cập Nhật Hàng Ngày",
    28: "Chuyên Mục World Cup"
};

var PAGE_SIZE = 20;

// GET JSON tu API. Tra ve doi tuong JSON hoac null neu loi.
// Pacing: nghi jitter truoc moi request (quy tac 11 AGENTS.md).
// timeoutMs: gioi han cho (ms); 0 = khong gioi han.
function fetchJson(url, timeoutMs) {
    var res = null;
    try {
        rateLimitDelay(API_BASE_URL, 400, 1000);
    } catch (e0) {
    }
    try {
        var opts = { headers: { "Accept": "application/json" } };
        if (typeof timeoutMs === "number" && !isNaN(timeoutMs) && timeoutMs > 0) {
            opts.timeout = Math.floor(timeoutMs);
        }
        res = fetch(url, opts);
    } catch (e) {
        console.log("fetchJson loi: " + e);
        return null;
    }
    if (!res || !res.ok) {
        console.log("fetchJson HTTP " + (res ? res.status : 0) + ": " + url);
        return null;
    }
    try {
        return res.json();
    } catch (e2) {
        console.log("fetchJson .json() loi: " + e2);
        return null;
    }
}

// X-Visitor-Id on dinh cho thiet bi (API chi tiet cua site gui kem header
// nay); luu 1 lan trong localStorage cua extension, dung lai cac lan sau.
function visitorId() {
    var key = "v2048ai_visitor";
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            var saved = localStorage.getItem(key);
            if (saved) return saved;
            var hex = "0123456789abcdef";
            var id = "v";
            var i = 0;
            for (i = 0; i < 32; i++) {
                id += hex.charAt(Math.floor(Math.random() * 16));
            }
            try { localStorage.setItem(key, id); } catch (e2) { }
            return id;
        }
    } catch (e) { }
    return "v2048ai-guest";
}

// Gọi API chi tiet 1 video (co timeout 8 giay vi endpoint nay treo tu VM).
// Tra ve doi tuong video (data) hoac null.
function fetchDetailApi(id) {
    var res = null;
    try {
        rateLimitDelay(API_BASE_URL, 400, 1000);
    } catch (e0) {
    }
    try {
        res = fetch(API_BASE_URL + "/api/v1/videos/" + id, {
            headers: { "Accept": "application/json", "X-Visitor-Id": visitorId() },
            timeout: 8000
        });
    } catch (e) {
        console.log("fetchDetailApi loi: " + e);
        return null;
    }
    if (!res || !res.ok) {
        console.log("fetchDetailApi HTTP " + (res ? res.status : 0) + " id=" + id);
        return null;
    }
    try {
        var json = res.json();
        if (json && json.data && json.data.id) return json.data;
        return null;
    } catch (e2) {
        console.log("fetchDetailApi .json() loi: " + e2);
        return null;
    }
}

// Cache 1 video vao localStorage cua extension (khoa theo id).
function cacheVideo(item) {
    if (!item || !item.id) return;
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            localStorage.setItem("v2048ai_" + item.id, JSON.stringify(item));
        }
    } catch (e) { }
}

// Doc 1 video tu cache; tra ve doi tuong video hoac null.
function cachedVideo(id) {
    try {
        if (typeof localStorage === "undefined" || !localStorage) return null;
        var raw = localStorage.getItem("v2048ai_" + id);
        if (!raw) return null;
        var item = JSON.parse(raw);
        if (item && item.id) return item;
        return null;
    } catch (e) {
        return null;
    }
}

// Lay video theo id: cache truoc, roi moi goi API chi tiet (co timeout).
function getVideo(id) {
    var item = cachedVideo(id);
    if (item) return item;
    item = fetchDetailApi(id);
    if (item) cacheVideo(item);
    return item;
}

// Anh cover cua API:
//   - CDN ma hoa XOR madou*.ymkizv84.work va cloudfront -> tach path tuong
//     doi day qua API_BASE_URL/api/v1/image/proxy?path=<rel>&size=medium de
//     server tu giai ma XOR + nen sang JPEG nhe (tru /hr-ai/images/madou/
//     cua short-dramas bi proxy tra 502 nen giu nguyen URL).
//   - "/api/v1/image/proxy?..." -> ghep API_BASE_URL + them size=medium.
//   - duong dan tuong doi ("image/...", "spf/...", "spc/...", ...) -> qua
//     API_BASE_URL/api/v1/image/proxy?path=<encoded>&size=medium.
//   - URL tuyet doi khac -> giu nguyen.
function coverUrl(u) {
    var s = String(u === undefined || u === null ? "" : u).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (s.indexOf("//") === 0) s = "https:" + s;
    var cdnMatch = s.match(/^https?:\/\/(?:madou(?:-test)?\.ymkizv84\.work|d3t4z7ziql7nr5\.cloudfront\.net)\/(.+)$/i);
    if (cdnMatch) {
        var rel = cdnMatch[1];
        if (rel.indexOf("hr-ai/images/madou/") === 0) return s;
        return API_BASE_URL + "/api/v1/image/proxy?path=" + encodeURIComponent(rel) + "&size=medium";
    }
    if (s.indexOf("http") === 0) return s;
    if (s.indexOf("/api/v1/image/proxy") === 0) {
        var proxied = API_BASE_URL + s;
        if (proxied.indexOf("size=") === -1) {
            proxied += (proxied.indexOf("?") === -1 ? "?" : "&") + "size=medium";
        }
        return proxied;
    }
    if (s.indexOf("/api/") === 0) return API_BASE_URL + s;
    if (s.charAt(0) === "/") return BASE_URL + s;
    return API_BASE_URL + "/api/v1/image/proxy?path=" + encodeURIComponent(s) + "&size=medium";
}

// Ghe / thay so trang ?page=N vao URL danh sach cua API.
function apiPagedUrl(url, page) {
    var n = parseInt(page, 10);
    if (isNaN(n) || n < 1) n = 1;
    if (url.indexOf("page=") !== -1) return url.replace(/([?&])page=\d+/, "$1page=" + n);
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "page=" + n;
}

// Dinh dang thoi luong: 1701 giay -> "28 phut", 7243 giay -> "2 gio 1 phut".
function formatDuration(sec) {
    var s = parseInt(sec, 10);
    if (isNaN(s) || s <= 0) return "";
    var m = Math.floor(s / 60);
    if (m < 60) return m + " phút";
    var h = Math.floor(m / 60);
    var rm = m % 60;
    return h + " giờ" + (rm > 0 ? " " + rm + " phút" : "");
}

// Parse trang danh sach/tim kiem cua API thanh {items, next}.
// Loc cung: chi giu video thuoc 23 categoryId duoc phep (xem dau file).
// items: {name, cover, link, description, tag, host}; next: so trang ke
// ("") = het. Link muc tro ve trang chi tiet /media/video/<id>.
function listItems(json) {
    var out = { items: [], next: "" };
    if (!json || !json.data || !json.data.items) return out;
    var arr = json.data.items;
    var seen = {};
    var i = 0;
    for (i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || !it.id) continue;
        if (!ALLOWED_CATS[it.categoryId]) continue;
        var link = BASE_URL + "/media/video/" + it.id;
        if (seen[link]) continue;
        seen[link] = true;
        cacheVideo(it);
        var tag = formatDuration(it.durationSec);
        var desc = CAT_NAMES[it.categoryId] || it.categoryName || "";
        if (it.viewCount) desc = desc ? desc + " · " + it.viewCount + " lượt xem" : it.viewCount + " lượt xem";
        out.items.push({
            name: it.title || ("Video " + it.id),
            cover: coverUrl(it.coverUrl),
            link: link,
            description: desc,
            tag: tag,
            host: BASE_URL
        });
    }
    var cur = parseInt(json.data.page, 10);
    var total = parseInt(json.data.totalPages, 10);
    if (!isNaN(cur) && !isNaN(total) && cur < total) out.next = String(cur + 1);
    return out;
}

// Id video tu URL chi tiet /media/video/<id> (co the kem ?v=...).
function videoIdFromUrl(url) {
    var m = String(url || "").match(/\/media\/video\/(\d+)/);
    return m ? m[1] : "";
}

// videoUrl (duong dan .m3u8 tuong doi) tu query ?v=<encoded> trong URL
// muc luc (toc.js dat). Tra ve "" neu khong co.
function videoUrlFromChapterUrl(url) {
    var m = String(url || "").match(/[?&]v=([^&#]+)/);
    if (!m) return "";
    try {
        return decodeURIComponent(m[1]);
    } catch (e) {
        return m[1];
    }
}

// ===== Phim ngan (short-dramas) — them 23/11 theo yeu cau cua Anh =====
// API (do tu chunk lazy shortDrama-*.js cua site, kiem chung live 23/11):
//   danh sach:  /api/v1/short-dramas?productId=1&sortBy=heat&page=N&size=20
//               -> {code, message, data: {items, total, page, size, totalPages}}
//   chi tiet:   /api/v1/short-dramas/<id>?productId=1
//               -> data {id, title, description, coverUrl, rating,
//                  episodeCount, heatCount, publishedAt, episodes[]}
//   episodes[]: {videoId, episodeNo, title, videoUrl (.m3u8 tuong doi),
//                durationSec} — phat qua proxy m3u8 nhu video thuong.
// Thieu productId thi API tra 400 "thieu tham so" — luon kem productId=1.

// Id phim ngan tu URL chi tiet /media/short-dramas/<id> (co the kem
// /episodes/<no> va ?v=...). Tra ve "" neu khong phai URL phim ngan.
function dramaIdFromUrl(url) {
    var m = String(url || "").match(/\/media\/short-dramas\/(\d+)/);
    return m ? m[1] : "";
}

// So tap tu URL /media/short-dramas/<id>/episodes/<no>. Tra ve 0 neu khong co.
function episodeNoFromUrl(url) {
    var m = String(url || "").match(/\/episodes\/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
}

// Goi API chi tiet 1 phim ngan (co timeout 8 giay nhu video). Tra ve
// doi tuong phim (data, kem episodes) hoac null.
function fetchDramaApi(id) {
    var res = null;
    try {
        rateLimitDelay(API_BASE_URL, 400, 1000);
    } catch (e0) {
    }
    try {
        res = fetch(API_BASE_URL + "/api/v1/short-dramas/" + id + "?productId=1", {
            headers: { "Accept": "application/json", "X-Visitor-Id": visitorId() },
            timeout: 8000
        });
    } catch (e) {
        console.log("fetchDramaApi loi: " + e);
        return null;
    }
    if (!res || !res.ok) {
        console.log("fetchDramaApi HTTP " + (res ? res.status : 0) + " id=" + id);
        return null;
    }
    try {
        var json = res.json();
        if (json && json.data && json.data.id) return json.data;
        return null;
    } catch (e2) {
        console.log("fetchDramaApi .json() loi: " + e2);
        return null;
    }
}

// Cache 1 phim ngan vao localStorage cua extension (khoa rieng theo id,
// tach khoi cache video de khong trung id).
function cacheDrama(item) {
    if (!item || !item.id) return;
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            localStorage.setItem("v2048ai_drama_" + item.id, JSON.stringify(item));
        }
    } catch (e) { }
}

// Doc 1 phim ngan tu cache; tra ve doi tuong phim hoac null.
function cachedDrama(id) {
    try {
        if (typeof localStorage === "undefined" || !localStorage) return null;
        var raw = localStorage.getItem("v2048ai_drama_" + id);
        if (!raw) return null;
        var item = JSON.parse(raw);
        if (item && item.id) return item;
        return null;
    } catch (e) {
        return null;
    }
}

// Lay phim ngan theo id: uu tien ban cache CO episodes (detail day du);
// cache tu danh sach (chua co episodes) thi goi API chi tiet de bo sung.
function getDrama(id) {
    var item = cachedDrama(id);
    if (item && item.episodes && item.episodes.length > 0) return item;
    var full = fetchDramaApi(id);
    if (full) {
        cacheDrama(full);
        return full;
    }
    return item;
}

// Parse trang danh sach phim ngan thanh {items, next} (khong loc category
// nhu video — phim ngan la muc rieng Anh duyet them 23/11). Link muc tro
// ve trang chi tiet /media/short-dramas/<id>.
function dramaListItems(json) {
    var out = { items: [], next: "" };
    if (!json || !json.data || !json.data.items) return out;
    var arr = json.data.items;
    var seen = {};
    var i = 0;
    for (i = 0; i < arr.length; i++) {
        var it = arr[i];
        if (!it || !it.id) continue;
        var link = BASE_URL + "/media/short-dramas/" + it.id;
        if (seen[link]) continue;
        seen[link] = true;
        cacheDrama(it);
        var desc = "";
        if (it.episodeCount) desc = it.episodeCount + " tập";
        if (it.rating) desc = desc ? desc + " · ★ " + it.rating : "★ " + it.rating;
        out.items.push({
            name: it.title || ("Phim ngắn " + it.id),
            cover: coverUrl(it.coverUrl),
            link: link,
            description: desc,
            tag: it.episodeCount ? (it.episodeCount + " tập") : "",
            host: BASE_URL
        });
    }
    var cur = parseInt(json.data.page, 10);
    var total = parseInt(json.data.totalPages, 10);
    if (!isNaN(cur) && !isNaN(total) && cur < total) out.next = String(cur + 1);
    return out;
}
