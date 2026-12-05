// search.js — renderer danh sach cho tab home/genre + stub tim kiem.
//
// Xpink KHONG co chuc nang tim kiem theo tu khoa: query khong phai duong
// dan bang thi tra loi tieng Viet ro rang la khong ho tro, khong tra ket
// qua gia. Query la duong dan bang ("/", "/ranking/rising/", ...) thi tai
// trang HTML cua bang do va tra ve 60 video that:
//   - Uu tien JSON trong script ranking-first-page (du rank, luot xem,
//     thoi luong, so luot luu).
//   - Du phong: the div.video-card tren trang (mp4, anh bia, id bai dang).
// Trang 2 dang /data/pages/<revision>/<view>-2.json tra 404 voi ca hai
// revision co trong trang nen chi tra trang 1 voi next rong.
// Trang /ranking/rising/ doi khi tra ve trang kiem tra chong bot (tieu de
// "One moment, please...") thay vi danh sach: khi do thu lai bang trinh
// duyet cua app (Engine.newBrowser) de vuot qua buoc kiem tra roi doc
// lai trang; neu van khong doc duoc thi bao loi tieng Viet ro rang.
//
// Tai len: file config.js, file rate-limit.js, file helper.js,
// file fetch-helpers.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');
load('fetch-helpers.js');

// Tach duong dan bang khoi query: chap ca duong dan "/..." va URL day du.
function rankingPath(query) {
    var q = String(query || "");
    var m = q.match(/^https?:\/\/[^\/]+(\/[^?#]*)/);
    if (m) return m[1];
    var cut = q.indexOf("?");
    if (cut !== -1) q = q.substring(0, cut);
    var cut2 = q.indexOf("#");
    if (cut2 !== -1) q = q.substring(0, cut2);
    return q;
}

// Trang nay co phai trang kiem tra chong bot khong (khong co danh sach).
function isLoaderDoc(doc) {
    try {
        var title = doc.select("title").text();
        if (title && title.indexOf("One moment") !== -1) return true;
        var html = doc.html();
        if (html && html.indexOf("One moment, please") !== -1) return true;
    } catch (e) {
    }
    return false;
}

// Tai trang bang trinh duyet cua app (vuot trang kiem tra chong bot):
// mo trang, doi buoc kiem tra tu chay xong roi doc lai HTML vai lan.
// Tra ve Document hoac null.
function browserDoc(url) {
    try {
        if (typeof Engine === "undefined" || !Engine || typeof Engine.newBrowser !== "function") return null;
        var browser = Engine.newBrowser();
        if (!browser) return null;
        var doc = null;
        try {
            doc = browser.launch(url, 20000);
            var tries = 0;
            while (doc && tries < 3) {
                if (doc.select(".video-card").size() > 0) break;
                try { sleep(4000); } catch (e0) {}
                try { doc = browser.html(4000); } catch (e1) { break; }
                tries++;
            }
        } catch (e2) {
            console.log("browserDoc loi: " + e2);
        }
        try { if (browser.close) browser.close(); } catch (e3) {}
        return doc;
    } catch (e) {
        return null;
    }
}

// Trich danh sach video tu 1 Document: JSON truoc, DOM sau.
function itemsFromDoc(doc, path) {
    var items = [];
    var seen = {};
    var i = 0;
    try {
        var page = parseRankingJson(doc.html());
        if (page && page.items && page.items.length > 0) {
            for (i = 0; i < page.items.length; i++) {
                var item = itemFromJson(path, page.items[i]);
                if (item && !seen[item.link]) {
                    seen[item.link] = true;
                    items.push(item);
                }
            }
            if (items.length > 0) return items;
        }
    } catch (e0) {
    }
    try {
        var cards = doc.select(".video-card");
        for (i = 0; i < cards.size(); i++) {
            var card = itemFromCard(path, cards.get(i), i + 1);
            if (card && !seen[card.link]) {
                seen[card.link] = true;
                items.push(card);
            }
        }
    } catch (e1) {
    }
    return items;
}

function execute(query, page) {
    query = query || "";
    page = page || "1";

    // Chi co trang 1 (60 video); trang sau tra rong de bao het danh sach.
    if (page !== "" && page !== "1") return Response.success([], "");

    // Tim kiem theo tu khoa: site khong ho tro — bao ro bang tieng Viet.
    if (query.indexOf("/") !== 0 && query.indexOf("http") !== 0) {
        if (!query) return Response.error("Nhập từ khóa để tìm kiếm, hoặc mở một bảng xếp hạng ở trang chủ: Mới nhất, Tăng nhanh, 3 ngày, Tuần, Tháng.");
        return Response.error("Xpink không hỗ trợ tìm kiếm theo từ khóa. Hãy mở một bảng xếp hạng ở trang chủ: Mới nhất, Tăng nhanh, 3 ngày, Tuần, Tháng.");
    }

    var path = rankingPath(query);
    var title = boardTitle(path);
    if (!title) {
        return Response.error("Bảng xếp hạng không có trên Xpink: " + path + ". Chỉ có 5 bảng: Mới nhất (/), Tăng nhanh (/ranking/rising/), 3 ngày (/ranking/3days/), Tuần (/ranking/week/), Tháng (/ranking/month/).");
    }

    var url = BASE_URL + path;
    try {
        rateLimitDelay("xpink-video.com", 800, 1500);
    } catch (e0) {
    }
    var doc = fetchDoc(url);
    var items = [];
    if (doc) items = itemsFromDoc(doc, path);

    if (items.length === 0 && doc && isLoaderDoc(doc)) {
        var bdoc = browserDoc(url);
        if (bdoc) items = itemsFromDoc(bdoc, path);
        if (items.length === 0) {
            return Response.error("Xpink đang hiển thị trang kiểm tra (chống bot), chưa tải được bảng " + title + ". Thử lại sau ít phút.");
        }
    }

    if (items.length === 0) {
        return Response.error("Không tải được bảng xếp hạng " + title + " (" + url + "). Kiểm tra mạng rồi thử lại.");
    }
    return Response.success(items, "");
}
