// search.js — Tim kiem Me Doc Truyen Chu (medoctruyenchu.net).
//
// Trang GET /tim-kiem?key_word=... chi tra khung rong (ket qua khong
// render phia server — kiem chung live 2026-11-14: "dao quan", "ta co"
// deu 0 ket qua) nen tim kiem chay qua API goi y cua site:
//   1. GET trang chu, lay CSRF token trong window.SuuTruyen.csrfToken
//      VA cookie phien (laravel_session + XSRF-TOKEN) — token Laravel gan
//      voi session nen POST phai gui kem cookie CUNG phien thi token moi
//      hop le.
//   2. POST /ajax/search-story, JSON {key_word}, header X-CSRF-TOKEN +
//      Cookie. Tra JSON {success, stories: [{name, slug, ...}]}.
//
// NGUYEN NHAN 419 (task 297, kiem chung live 24/11 bang curl):
//   - token + cookie CUNG phien -> 200, tra dung "Ta Co Mot Toa Dao Quan".
//   - token phien A + cookie phien B (lech phien) -> 419 "CSRF token mismatch".
//   - token + KHONG cookie -> 419.
// Ban cu chi doc cookie qua localCookie.getCookie() — tren may that no
// co the tra cookie phien CU (da het han tren server) trong khi token
// lay moi tu GET vua roi, thanh cap lech phien -> 419 (device test 287,
// 24/11 12:32). Ban nay uu tien Set-Cookie tu CHINH response GET vua
// lay token (dam bao cung phien), localCookie chi la du phong; gap 419
// thi lay lai cap token + cookie moi roi thu dung 1 lan.
// POST tu VM chay duoc tu 24/11 (truoc day treo — tarpit IP datacenter
// co ve da het), nhung kiem chung cuoi van phai tren may that.
load("config.js");
load("rate-limit.js");

// Tach "name=value" tu header Set-Cookie cua mot response. headers co the
// la object {Set-Cookie: ...} voi gia tri la chuoi hoac mang chuoi; runtime
// co the gop nhieu Set-Cookie thanh 1 chuoi ngan cach bang ", " — nhung
// Expires cung chua dau phay nen chi tach o dau phay dung truoc ten cookie
// moi (ten khong chua khoang trang/dau cham phay, dung truoc dau "=").
// Chi lay cac cap name=value, bo cac thuoc tinh (path, expires, ...).
function parseSetCookieHeaders(headers) {
    var pairs = [];
    if (!headers) return "";
    var keys = ["Set-Cookie", "set-cookie", "SET-COOKIE"];
    for (var ki = 0; ki < keys.length; ki++) {
        var v = null;
        try {
            v = headers[keys[ki]];
        } catch (e) {
            v = null;
        }
        if (v === null || v === undefined || v === "") continue;
        var chunks = [];
        if (typeof v === "string") {
            chunks = v.split(/,\s*(?=[A-Za-z0-9_\-]+\=)/);
        } else if (v && typeof v.length === "number") {
            for (var i = 0; i < v.length; i++) chunks.push(String(v[i]));
        } else {
            chunks = [String(v)];
        }
        for (var j = 0; j < chunks.length; j++) {
            var c = String(chunks[j] || "");
            var semi = c.indexOf(";");
            var pair = (semi >= 0 ? c.substring(0, semi) : c).trim();
            if (pair && pair.indexOf("=") > 0) pairs.push(pair);
        }
        if (pairs.length > 0) break;
    }
    return pairs.join("; ");
}

// GET trang chu: lay token + cookie CUNG phien voi token.
// Tra {token, cookies} hoac {error}.
function fetchTokenAndCookies() {
    var rr = null;
    try {
        rr = pacedFetch(BASE_URL + "/", { referer: BASE_URL + "/" });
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

    // Uu tien Set-Cookie tu chinh response GET vua roi (cung phien voi
    // token). localCookie chi la du phong khi runtime khong tra header
    // Set-Cookie — no co the tra cookie phien cu da het han (lech phien).
    var cookies = parseSetCookieHeaders(rr.headers);
    if (!cookies) {
        try {
            if (typeof localCookie !== "undefined" && localCookie.getCookie) {
                cookies = String(localCookie.getCookie(BASE_URL + "/") || "");
            }
        } catch (e3) {
        }
    }
    return { token: m[1], cookies: cookies };
}

// POST /ajax/search-story voi 1 cap token + cookie.
// Tra {json, status} hoac {error, status}.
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
