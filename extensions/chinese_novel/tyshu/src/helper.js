// helper.js — Ham dung chung cho TianYa ShuKu (tyshu.cc).
//
// Co che site (kiem chung tu VM 2026-11-23, curl UA trinh duyet):
// - Truyen: /<the-loai>/<id>/ (vd /ys/12118/), chuong:
//   /<the-loai>/<id>/<cid>.html. The loai: /<the-loai>/ (15 muc).
// - Trang the loai: 1 trang duy nhat, khong phan trang, khong anh bia
//   trong danh sach. Danh sach: ol.list-featured li > h3 > a[href]
//   (ten truyen) + span > a[href^="/writer/"] (tac gia).
//   Mau /ys/: 820 link truyen.
// - Chi tiet: h1 ten truyen; tac gia a[href^="/writer/"]; bia
//   meta og:image (/d/file/...jpg); mo ta meta description (day du hon
//   doan gioi thieu tren trang, doan tren trang bi cat "...").
// - Muc luc: ol#list-ol li > h3 > a[href$=".html"] (title + text la ten
//   chuong), tang dan, nam ngay tren trang chi tiet (khong phan trang).
//   Mau /ys/12118/: 85 chuong.
// - Chuong: noi dung article.article-post cac the <p>, tieu de
//   h1.secondfont. Chuong 1 mau ~3.694 ky tu text, khong PUA, khong
//   VIP/login. UTF-8 (meta charset UTF-8) — khong can gbk.js.
// - Tim kiem: form POST /e/search/index.php (keyboard, show=title,
//   tempid=1) kieu EmpireCMS; /e/search/ bi Cloudflare chan tu VM nen
//   search.js dung WebView (xem search.js).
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
function fetchTyDoc(url, options) {
    options = options || {};
    var r = null;
    try {
        r = pacedFetch(url, options);
    } catch (e) {
        return { error: "Không tải được trang (lỗi mạng): " + url };
    }
    if (!r) return { error: "Không tải được trang: " + url };
    if (r.error === "cooldown") {
        return { error: rateLimitErrorMessage("天涯书库", pacedHostOf(url), r.cooldownRemainingMs) };
    }
    if (!r.ok) {
        var st = r.status || 0;
        if (st === 429 || st === 405) {
            return { error: rateLimitErrorMessage("天涯书库", pacedHostOf(url), r.cooldownRemainingMs) };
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
        return { error: "Trang đang yêu cầu xác minh Cloudflare — hãy mở tyshu.cc trong trình duyệt của app một lần rồi thử lại." };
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

// Link truyen: /<the-loai>/<id>/ (khong phai link chuong .html,
// khong phai /writer/).
function isBookHref(href) {
    var h = String(href || "").trim();
    return /^\/[a-z]+\/\d+\/?$/.test(h);
}

// Ten the loai theo slug (tra "" neu khong biet).
function categoryTitle(slug) {
    for (var i = 0; i < CATEGORIES.length; i++) {
        if (CATEGORIES[i][1] === slug) return CATEGORIES[i][0];
    }
    return "";
}

// --- Thu thap danh sach truyen tu 1 trang danh sach ------------------------
// Trang the loai: ol.list-featured li (a[href] ten truyen + a[href^
// "/writer/"] tac gia), khong anh bia. Trang ket qua tim kiem EmpireCMS
// dung cung dang link truyen — parser tong quat theo isBookHref de dung
// chung cho gen.js va search.js.
function parseBookList(doc) {
    var items = [];
    var seen = {};

    function pushItem(name, link, author) {
        if (!name || !link) return;
        var full = normalizeUrl(link);
        if (!full || seen[full]) return;
        seen[full] = true;
        items.push({ name: name, link: full, cover: "", description: author || "", host: BASE_URL });
    }

    var lis = doc.select("ol.list-featured li");
    if (lis.size() > 0) {
        for (var i = 0; i < lis.size(); i++) {
            var li = lis.get(i);
            var links = li.select("a[href]");
            var name = "";
            var link = "";
            var author = "";
            for (var j = 0; j < links.size(); j++) {
                var a = links.get(j);
                var href = String(a.attr("href") || "").trim();
                if (!href) continue;
                if (href.indexOf("/writer/") === 0) {
                    if (!author) author = cleanText(a.text());
                    continue;
                }
                if (!link && isBookHref(href)) {
                    link = href;
                    name = cleanText(a.text());
                }
            }
            pushItem(name, link, author);
        }
        return items;
    }

    // Fallback tong quat (trang ket qua tim kiem): moi link dang
    // /<the-loai>/<id>/ co text du dai.
    var anchors = doc.select("a[href]");
    for (var k = 0; k < anchors.size(); k++) {
        var el = anchors.get(k);
        var h = String(el.attr("href") || "").trim();
        if (!isBookHref(h)) continue;
        var t = cleanText(el.text());
        if (t.length < 2) continue;
        pushItem(t, h, "");
    }
    return items;
}
