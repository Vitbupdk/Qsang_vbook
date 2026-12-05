// helper.js — ham dung chung cua extension Xpink Video.
//
// Khao sat that 2026-12-05 (curl, pacing 1 request/lan):
//   /                    200, 60 video, tieu de "24 gio"
//   /ranking/rising/     luc tra 200 du 60 video, luc tra trang kiem tra
//                        chong bot (tieu de "One moment, please...")
//   /ranking/3days/      200, 60 video, tieu de "3 ngay"
//   /ranking/week/       200, 60 video, tieu de "1 tuan"
//   /ranking/month/      200, 60 video, tieu de "1 thang"
//   /videos/             trang kiem tra chong bot (khong dung lam bang)
//   1 URL .mp4 video.twimg.com HEAD 200, Content-Type video/mp4.
// Moi muc JSON trong script ranking-first-page:
//   {rank, post, author, thumbnail, photo, photos, video, videoKey,
//    duration (ms), views, last, saveCount} — total 1000, pageSize 60.
// Trang 2 dang /data/pages/<revision>/<view>-2.json tra 404 voi ca hai
// revision co trong trang (listing-data va snapshot) nen search.js chi
// tra trang 1 (60 video) voi next rong.
// The video-card tren trang: a.preview-link[href] la mp4, img[src] la anh
// bia pbs.twimg.com, img[alt] la "dong · <post>".
//
// File nay duoc nap boi cac script khac, KHONG nap them file nao o day.
// Script phai nap file config.js truoc file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

// 5 bang xep hang duoc mo (duong dan -> ten tieng Viet).
var BOARDS = {
    "/": "Mới nhất",
    "/ranking/rising/": "Tăng nhanh",
    "/ranking/3days/": "3 ngày",
    "/ranking/week/": "Tuần",
    "/ranking/month/": "Tháng"
};

function boardTitle(path) {
    var t = BOARDS[path];
    return t ? t : "";
}

// Cat khoang trang thua (gom ca khoang trang toan giac U+3000) va trim.
function cleanText(s) {
    return String(s === undefined || s === null ? "" : s)
        .replace(/[\s\u3000]+/g, " ")
        .trim();
}

// Doc gia tri 1 tham so query (?ten=...) trong URL, da giai ma.
// Tra ve "" neu khong co.
function getParam(url, name) {
    var m = String(url || "").match(new RegExp("[?&]" + name + "=([^&#]*)"));
    if (!m) return "";
    try {
        return decodeURIComponent(m[1]);
    } catch (e) {
        return m[1];
    }
}

// Id bai dang X tu URL chi tiet tong hop /v/<post>?v=...
function postFromUrl(url) {
    var m = String(url || "").match(/\/v\/(\d+)/);
    return m ? m[1] : "";
}

// Id video trong duong dan mp4 video.twimg.com/amplify_video/<id>/...
function videoIdFromMp4(mp4) {
    var m = String(mp4 || "").match(/amplify_video\/(\d+)/);
    return m ? m[1] : "";
}

// Link .mp4 tu query ?v=<encoded> trong URL muc luc; neu URL da la .mp4
// thi tra thang URL do. Tra ve "" neu khong co.
function videoFromUrl(url) {
    var s = String(url || "");
    var v = getParam(s, "v");
    if (v) return v;
    if (s.indexOf(".mp4") !== -1) return s;
    return "";
}

// Anh bia tu query ?t=<encoded> trong URL chi tiet tong hop.
function thumbFromUrl(url) {
    return getParam(url, "t");
}

// Ten hien thi cua 1 video: "Hang <rank> · <post>" (co hang) hoac
// "Video <post>" (khong co hang).
function detailName(post, rank) {
    var p = String(post || "");
    if (!p) p = "không rõ";
    if (rank && rank > 0) return "Hạng " + rank + " · " + p;
    return "Video " + p;
}

// Dinh dang thoi luong mili-giay thanh "M:SS", vd. 226425 -> "3:46".
function fmtDurationMs(ms) {
    var n = parseInt(ms, 10);
    if (isNaN(n) || n <= 0) return "";
    var totalSec = Math.floor(n / 1000);
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    return m + ":" + (s < 10 ? "0" + s : "" + s);
}

// Dinh dang so nguyen theo kieu Viet Nam: 1166527 -> "1.166.527".
function fmtNum(n) {
    var s = String(parseInt(n, 10));
    if (s === "NaN") return "";
    var out = "";
    var i = 0;
    var count = 0;
    for (i = s.length - 1; i >= 0; i--) {
        out = s.charAt(i) + out;
        count++;
        if (count % 3 === 0 && i > 0) out = "." + out;
    }
    return out;
}

// URL chi tiet tong hop cua 1 video: giu du thong tin de detail/toc/chap
// khong can goi lai site (mau ?v= cua 2048ai).
function detailLink(board, post, video, thumb, rank, durMs, views, saves) {
    var link = BASE_URL + "/v/" + post;
    link += "?v=" + encodeURIComponent(video);
    link += "&t=" + encodeURIComponent(thumb || "");
    link += "&r=" + (rank || 0);
    link += "&d=" + (durMs || 0);
    link += "&w=" + (views || 0);
    link += "&s=" + (saves || 0);
    link += "&b=" + encodeURIComponent(board || "/");
    return link;
}

// Mo ta ngan cho muc danh sach: "3:46 · 1.166.527 luot xem · Da luu 199".
function statsText(durMs, views, saves) {
    var desc = "";
    var d = fmtDurationMs(durMs);
    if (d) desc += d;
    if (views && views > 0) desc += (desc ? " · " : "") + fmtNum(views) + " lượt xem";
    if (saves && saves > 0) desc += (desc ? " · " : "") + "Đã lưu " + fmtNum(saves);
    return desc;
}

// Mot muc danh sach tu 1 item JSON trong script ranking-first-page.
function itemFromJson(board, it) {
    if (!it || !it.post || !it.video) return null;
    var rank = parseInt(it.rank, 10);
    if (isNaN(rank)) rank = 0;
    var post = String(it.post);
    var video = String(it.video);
    var thumb = String(it.thumbnail || "");
    return {
        name: detailName(post, rank),
        cover: thumb,
        link: detailLink(board, post, video, thumb, rank, it.duration || 0, it.views || 0, it.saveCount || 0),
        description: statsText(it.duration || 0, it.views || 0, it.saveCount || 0),
        tag: rank > 0 ? ("Hạng " + rank) : "",
        host: BASE_URL,
        referrerpolicy: "no-referrer"
    };
}

// Mot muc danh sach tu 1 the div.video-card tren trang HTML.
function itemFromCard(board, el, rank) {
    var a = el.select("a.preview-link").first();
    if (a === null) return null;
    var mp4 = a.attr("href");
    if (!mp4 || mp4.indexOf(".mp4") === -1) return null;
    var img = el.select("img").first();
    var thumb = "";
    var alt = "";
    if (img !== null) {
        thumb = img.attr("src") || "";
        alt = img.attr("alt") || "";
    }
    var post = "";
    var m = alt.match(/(\d{10,})/);
    if (m) {
        post = m[1];
    } else {
        post = videoIdFromMp4(mp4);
    }
    if (!post) return null;
    return {
        name: detailName(post, rank),
        cover: thumb,
        link: detailLink(board, post, mp4, thumb, rank, 0, 0, 0),
        description: "",
        tag: rank > 0 ? ("Hạng " + rank) : "",
        host: BASE_URL,
        referrerpolicy: "no-referrer"
    };
}

// Trich JSON trong script ranking-first-page tu HTML day du cua trang.
// Tra ve doi tuong page (co items, total, pageSize) hoac null.
function parseRankingJson(html) {
    try {
        var k = html.indexOf('id="ranking-first-page"');
        if (k === -1) return null;
        var s = html.indexOf(">", k);
        if (s === -1) return null;
        var e = html.indexOf("</script>", s);
        if (e === -1) return null;
        var raw = html.substring(s + 1, e);
        var data = JSON.parse(raw);
        if (data && data.page && data.page.items) return data.page;
        return null;
    } catch (err) {
        return null;
    }
}
