// search.js — Tim kiem Me Doc Truyen Chu (medoctruyenchu.net).
//
// Trang GET /tim-kiem?key_word=... chi tra khung rong (ket qua khong
// render phia server — kiem chung live 2026-11-14: "dao quan", "ta co"
// deu 0 ket qua) nen tim kiem chay qua API goi y cua site:
//   1. GET trang chu (kem cache-buster), lay CSRF token trong
//      window.SuuTruyen.csrfToken VA cookie phien day du tu
//      localCookie — token Laravel gan voi session nen POST phai gui kem
//      cookie CUNG phien thi token moi hop le.
//   2. POST /ajax/search-story, JSON {key_word}, header X-CSRF-TOKEN +
//      Cookie. Tra JSON {success, stories: [{name, slug, ...}]}.
//
// NGUYEN NHAN 419 (task 297, kiem chung live 24/11 bang curl):
//   - token + cookie CUNG phien -> 200, tra dung "Ta Co Mot Toa Dao Quan".
//   - token phien A + cookie phien B (lech phien) -> 419 "CSRF token mismatch".
//   - token + KHONG cookie -> 419.
// Fix vong 1 (24/11 sang) doc Set-Cookie tu response.headers: SAI — hop
// dong extension-api.md ghi response.headers chi giu "first value" cho
// moi key, nen 2 header Set-Cookie (XSRF-TOKEN truoc, session sau) chi
// lo duoc XSRF-TOKEN; POST chi gui XSRF, khong co session -> 419 tren
// may that (device test 15:25 FAIL 2 lan; probe cua Bep: Set-Cookie tu
// GET chi co 1 cookie XSRF-TOKEN 353 ky tu, KHONG co session).
// Fix vong 2 (ban nay): KHONG doc Set-Cookie tu header nua. Cookie
// phien day du chi lay tu localCookie.getCookie() — CookieManager cua
// app, kiem chung tren may that 2026-11-14 tra 720 ky tu, co ca
// medoctruyenchu_session (probe 15:25 cung thay localCookie CO session
// 720 ky tu). GET kem cache-buster (?_=timestamp) de tranh app tra
// trang chu tu cache voi token cua phien cu (token cu + session moi
// cung 419). Gap 419 thi GET moi + doc lai localCookie roi thu dung
// 1 lan. Neu localCookie rong thi POST khong gui header Cookie (de
// runtime tu gui jar neu co), khong gui Cookie chi co XSRF-TOKEN.
// POST tu VM chay duoc tu 24/11 (truoc day treo — tarpit IP datacenter
// co ve da het), nhung kiem chung cuoi van phai tren may that.
load("config.js");
load("rate-limit.js");

// GET trang chu: lay token + cookie CUNG phien voi token.
// Tra {token, cookies} hoac {error}. Cache-buster tren URL de tranh
// app tra trang chu tu cache voi token cua phien cu.
function fetchTokenAndCookies() {
    var rr = null;
    try {
        rr = pacedFetch(BASE_URL + "/?_=" + new Date().getTime(), { referer: BASE_URL + "/" });
    } catch (e) {
        return { error: "Không tải được dữ liệu (lỗi mạng): " + BASE_URL + "/" };
    }
    if (!rr || !rr.ok) {
        return { error: "Không tải được dữ liệu (HTTP " + (rr ? rr.status : 0) + "): " + BASE_URL + "/" };
    }
    var homeText = "";
    try {
        homeText = rr.res.text() + "";
    } catch (e2) {
        return { error: "Không đọc được dữ liệu: " + BASE_URL + "/" };
    }
    var m = homeText.match(/csrfToken:\s*'([^']+)'/);
    if (!m) return { error: "Không lấy được mã xác thực tìm kiếm, thử lại sau." };

    // Cookie phien day du chi co trong CookieManager cua app (doc qua
    // localCookie) — response.headers chi giu gia tri Set-Cookie DAU
    // TIEN (XSRF-TOKEN), khong thay duoc session cookie. GET vua roi
    // da lam moi jar (server cap lai ca 2 cookie, kiem chung bang curl
    // 24/11: gui session cu van cap lai du 2 cookie, gui session gia
    // thi cap session moi + token moi).
    var cookies = "";
    try {
        if (typeof localCookie !== "undefined" && localCookie.getCookie) {
            cookies = String(localCookie.getCookie(BASE_URL + "/") || "");
        }
    } catch (e3) {
    }
    return { token: m[1], cookies: cookies };
}

// POST /ajax/search-story voi 1 cap token + cookie.
// Tra {json, status} hoac {error, status}. Khong gui header Cookie khi
// khong co cookie (de runtime tu gui jar neu co) — gui Cookie chi co
// XSRF-TOKEN thi chac chan 419 vi thieu session.
function postSearch(q, token, cookies) {
    var headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-CSRF-TOKEN": token
    };
    if (cookies) headers["Cookie"] = cookies;

    var r = mdcFetchText(BASE_URL + "/ajax/search-story", {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ key_word: q }),
        referer: BASE_URL + "/"
    });
    if (r.error) return { error: r.error, status: r.status || 0 };
    var json = null;
    try {
        json = JSON.parse(r.text || "");
    } catch (e) {
        return { error: "Không đọc được kết quả tìm kiếm.", status: 0 };
    }
    return { json: json, status: 200 };
}

function execute(query, page) {
    var q = String(query || "").trim();
    if (!q) return Response.error("Nhập từ khóa để tìm truyện");
    var p = parseInt(page, 10);
    if (isNaN(p) || p < 1) p = 1;
    if (p > 1) return Response.success([], "");

    var first = fetchTokenAndCookies();
    if (first.error) return Response.error(first.error);

    var r = postSearch(q, first.token, first.cookies);
    if (r.error && r.status === 419) {
        // 419 = token khong khop session (cookie lech phien / het han).
        // Lay lai cap token + cookie moi roi thu dung 1 lan.
        var second = fetchTokenAndCookies();
        if (!second.error) r = postSearch(q, second.token, second.cookies);
    }
    if (r.error) {
        if (r.status === 419) {
            return Response.error("Máy chủ từ chối mã xác thực tìm kiếm (HTTP 419), thử lại sau ít phút.");
        }
        return Response.error(r.error);
    }
    var json = r.json;
    if (!json || !json.success) {
        return Response.error("Không tìm thấy truyện nào với từ khóa này");
    }
    var stories = json.stories || [];
    var items = [];
    for (var i = 0; i < stories.length; i++) {
        var s = stories[i];
        var name = s.name ? String(s.name) : "";
        var slug = s.slug ? String(s.slug) : "";
        if (!name || !slug) continue;
        var cover = "";
        if (s.image) cover = String(s.image);
        else if (s.cover) cover = String(s.cover);
        else if (s.coverimg) cover = String(s.coverimg);
        // Task 287: KHONG doan URL /images/stories/<slug>.jpg nua —
        // kiem chung live 24/11: 9/10 URL mau theo dung mau nay 404
        // (ct=text/html 6.603 byte). Khong co anh thi tra "" de app
        // hien mac dinh, thay vi URL chet. Chu y: 1/10 mau van song
        // (cua_nham_ban_trai_duoc_chong_nhu_y.jpg 215x322 PIL OK) nen
        // list/detail GIU NGUYEN URL bia site tra ve, khong blank all.
        // author la object {id, name} (kiem chung live 2026-11-14) — lay
        // .name, khong String() truc tiep keo ra "[object Object]".
        var authorName = "";
        if (s.author) {
            if (typeof s.author === "object") authorName = s.author.name ? String(s.author.name) : "";
            else authorName = String(s.author);
        }
        items.push({
            name: name,
            link: BASE_URL + "/truyen/" + slug,
            cover: normalizeUrl(cover),
            description: authorName,
            tag: "",
            host: BASE_URL
        });
    }
    if (items.length === 0) return Response.error("Không tìm thấy truyện nào với từ khóa này");
    return Response.success(items, "");
}
