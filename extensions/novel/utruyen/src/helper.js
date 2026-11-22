// helper.js — Ham dung chung cho uTruyen (utruyen.com).
//
// Site VN, Next.js SSR day du cho danh sach / chi tiet / chuong
// (khong can giai ma, khong can WebView). Build moi theo bao cao
// research task 222 (muse-teamwork) muc 2.1: host build-ready #1.
//
// Co che site (kiem chung tu VM 2026-11-22):
// - Danh sach: the truyen a.group.block (anh bia img src /covers/*.webp,
//   tieu de h3, tac gia p, badge "Full" + "N ch"); 42 the/trang o
//   /the-loai/<slug>, /moi-cap-nhat, /danh-sach/truyen-hot, /truyen-full;
//   phan trang ?page=N (link /the-loai/co-dai?page=1..46).
// - The loai: trang /the-loai liet ke ~121 muc a[href^="/the-loai/"].
// - Tim kiem: GET /tim-kiem?q=<tu khoa> tra the truyen (30 the o mau
//   "anh trai"); khong thay link phan trang trong HTML mau — search.js
//   van thu &page=N va chi tra trang ke khi thay link page lon hon.
// - Chi tiet: /truyen/<slug> — h1 ten truyen; "Tac gia:" + span
//   font-semibold; "Trang thai:" + span font-medium; the loai la chip
//   a.rounded-full[href^="/the-loai/"]; mo ta div.prose; bia og:image
//   /covers/<slug>.webp.
// - Muc luc: khoi "Danh sach chuong" phan trang ?page=N, 50 chuong/trang,
//   tang dan (truyen mau dai 54 chuong = 2 trang: trang 1 chuong 1-50,
//   trang 2 chuong 51-54). Phia tren con khoi "Chuong moi nhat" trung
//   link chuong — toc.js cat HTML tu "Danh sach chuong" tro di roi moi
//   parse de khong dinh khoi moi nhat. Link chuong:
//   /truyen/<slug>/chuong/chuong-<n>, ten "Chuong N" trong span truncate.
// - Chuong: noi dung day du trong div.content-display (kiem chung:
//   chuong 1 truyen mau ~10.212 ky tu text, cac doan <p> sach, khong
//   quang cao trong div, khong can dang nhap). Tieu de chuong o h1.
// - Dung safeFirst() thay cho kiem tra truthy cua .first().
// - Dung pacedFetch() cua lib rate-limit.js (default headers +
//   pacing + retry 429/405/503).
//
// LUU Y ve file lib: file nay duoc cac script khac tai len, nen KHONG
// duoc tai them file nao khac o day. Script nao dung helper nay phai tai
// truoc theo thu tu: file config.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.

// --- Fetch 1 trang: tra {doc, rawHtml} hoac {error} -----------------------
// Doc rawHtml truoc roi Html.parse (chi doc body 1 lan — tranh double-read
// lam .html() tra null).
function fetchUPage(url, options) {
    options = options || {};
    var r = null;
    try {
        r = pacedFetch(url, options);
    } catch (e) {
        return { error: "Không tải được trang (lỗi mạng): " + url };
    }
    if (!r) return { error: "Không tải được trang: " + url };
    if (r.error === "cooldown") {
        return { error: rateLimitErrorMessage("uTruyen", pacedHostOf(url), r.cooldownRemainingMs) };
    }
    if (!r.ok) {
        var st = r.status || 0;
        if (st === 429 || st === 405) {
            return { error: rateLimitErrorMessage("uTruyen", pacedHostOf(url), r.cooldownRemainingMs) };
        }
        if (st) return { error: "Không tải được trang (HTTP " + st + "): " + url };
        return { error: "Không tải được trang (lỗi mạng): " + url };
    }
    var rawHtml = "";
    try {
        rawHtml = r.res.text();
    } catch (e2) {
        return { error: "Không đọc được nội dung trang: " + url };
    }
    if (!rawHtml) return { error: "Không đọc được nội dung trang: " + url };
    var doc = null;
    try {
        doc = Html.parse(rawHtml);
    } catch (e3) {
        return { error: "Không đọc được nội dung trang: " + url };
    }
    if (!doc) return { error: "Không đọc được nội dung trang: " + url };
    if (isChallengeDoc(doc)) {
        return { error: "Trang đang yêu cầu xác minh Cloudflare — hãy mở utruyen.com trong trình duyệt của app một lần rồi thử lại." };
    }
    return { doc: doc, rawHtml: rawHtml };
}

// --- Tien ich URL / text ---------------------------------------------------
function normalizeUrl(raw) {
    var u = String(raw || "").trim();
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.indexOf("http") !== 0) {
        if (u.charAt(0) !== "/") u = "/" + u;
        return BASE_URL + u;
    }
    return u.replace(/([^:])\/\/+/g, "$1/");
}

function cleanText(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
}

// --- Thu thap the truyen tu 1 trang danh sach -------------------------------
// The truyen: a.group.block > img[src=/covers/*.webp] (anh bia) + h3
// (ten) + p (tac gia) + badge span ("Full", "N ch"). Link dang
// /truyen/<slug> (khong co /chuong/ — loc bo neu dinh).
function collectStoryCards(doc) {
    var items = [];
    var seen = {};

    function pushItem(name, link, cover, description) {
        if (!name || !link) return;
        var full = normalizeUrl(link);
        if (!full || seen[full]) return;
        seen[full] = true;
        items.push({ name: name, link: full, cover: cover || "", description: description || "", host: BASE_URL });
    }

    var cards = doc.select("a.group.block");
    for (var i = 0; i < cards.size(); i++) {
        var card = cards.get(i);
        var link = String(card.attr("href") || "").trim();
        if (!link) continue;
        if (link.indexOf("/truyen/") === -1) continue;
        if (link.indexOf("/chuong/") !== -1) continue;

        var title = "";
        var titleEl = safeFirst(card.select("h3"));
        if (titleEl) title = cleanText(titleEl.text());
        if (!title) continue;

        var cover = "";
        var imgEl = safeFirst(card.select("img"));
        if (imgEl) {
            cover = String(imgEl.attr("src") || imgEl.attr("data-src") || "").trim();
            if (cover) cover = normalizeUrl(cover);
        }

        var author = "";
        var authorEl = safeFirst(card.select("p"));
        if (authorEl) author = cleanText(authorEl.text());

        var chapText = "";
        var spans = card.select("span");
        for (var j = 0; j < spans.size(); j++) {
            var st = cleanText(spans.get(j).text());
            if (/^\d+\s*ch$/.test(st)) { chapText = st; break; }
        }

        var description = "";
        if (author && chapText) description = author + " - " + chapText;
        else if (author) description = author;
        else if (chapText) description = chapText;

        pushItem(title, link, cover, description);
    }
    return items;
}

// --- Phan trang danh sach ---------------------------------------------------
// Tra token trang ke (chuoi) neu con link ?page=N lon hon trang hien tai.
function detectNextPageToken(doc, page) {
    var cur = parseInt(page, 10) || 1;
    var links = doc.select("a[href*='page=']");
    for (var i = 0; i < links.size(); i++) {
        var href = String(links.get(i).attr("href") || "");
        var m = href.match(/[?&]page=(\d+)/);
        if (m && parseInt(m[1], 10) > cur) return String(cur + 1);
    }
    return "";
}

// --- URL trang danh sach theo so trang --------------------------------------
// Trang 1: giu nguyen URL. Trang N>1: them ?page=N (hoac &page=N neu URL
// da co query).
function buildListPageUrl(url, page) {
    if (!page || page === "1") return url;
    var sep = url.indexOf("?") !== -1 ? "&" : "?";
    return url + sep + "page=" + page;
}
