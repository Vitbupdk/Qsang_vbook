// helper.js — ham dung chung cua extension 91成人短剧 (bizqnorh.com).
// Site:
//   danh sach: /duanju/ (mac dinh sap xep moi nhat), sap xep qua API
//     /api/list/fragment?scope=category&key=duanju&sort=new|hot&page=N
//     (tra ve doan HTML grid card); the card: a.card[href^="/duanju/"],
//     anh bia o img.p-img data-src, ten o h3, meta o .meta + .eps-flag.
//   tim kiem: /search/<tu-khoa>/ (ket qua tron nhieu loai — chi lay link
//     /duanju/); phan trang /search/<tu-khoa>/page/N/.
//   the loai: /biaoqian/<slug>/ (cung card nhu tren, phan trang
//     /biaoqian/<slug>/page/N/).
//   chi tiet: /duanju/<id>-<slug>/ — JSON-LD TVSeries (name, description,
//     genre, numberOfEpisodes), og:image, the loai link /biaoqian/<slug>/,
//     tap o .ep-grid a[href] (/duanju/<id>-<slug>/<n>/).
//   phat: POST /api/videos/<id>/episodes/<n>/playback (Referer = trang
//     phat, Content-Type application/json, body {}) -> data.streams.main
//     (.m3u8 truc tiep, HLS AES-128) + data.cdn (authKey/authValue).
// File nay duoc nap boi cac script khac, KHONG nap them file nao o day.
// Script phai nap file config.js, file config-helpers.js,
// file fetch-helpers.js, file rate-limit.js, file safe-first.js
// truoc file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : siteOrigin();
}

// Bo chu ky het han khoi URL anh bia. Site gan chu ky vao URL anh:
// the danh sach dung pic.qnlycc.cn/...jpeg?auth_key=<timestamp>-0-0-<hash>,
// og:image trang chi tiet dung expose.eisees.com/...jpeg?auth=<timestamp>-<hash>.
// Timestamp la moc het han (~2h ke tu luc trang duoc tao). App luu danh
// sach lai, qua han thi CDN tra 403/rong, anh bia khong tai duoc. CDN
// pic.qnlycc.cn khong bat buoc chu ky (URL bo tham so van tra 200, cung
// dung luong, co/khong Referer deu duoc — kiem chung live 23/11/2026,
// task 248), nen bo han tham so chu ky de anh khong het han. Host
// expose.eisees.com cua og:image tra rong khi chu ky het han (trang chi
// tiet phuc vu chu ky da het han luc kiem chung), trong khi cung duong
// dan /upload_01/... tren pic.qnlycc.cn tra anh that khong can chu ky —
// nen doi host expose sang pic, giu nguyen duong dan. Chi bo dung hai
// khoa auth_key/auth, giu nguyen cac tham so khac.
function stripCoverSignature(url) {
    var s = String(url || "");
    s = s.replace(/^https?:\/\/expose\.eisees\.com\//i, "https://pic.qnlycc.cn/");
    var q = s.indexOf("?");
    if (q === -1) return s;
    var base = s.substring(0, q);
    var query = s.substring(q + 1);
    var hash = "";
    var h = query.indexOf("#");
    if (h !== -1) {
        hash = query.substring(h);
        query = query.substring(0, h);
    }
    var parts = query.split("&");
    var kept = [];
    var i = 0;
    for (i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (!p) continue;
        var eq = p.indexOf("=");
        var key = eq === -1 ? p : p.substring(0, eq);
        if (key === "auth_key" || key === "auth") continue;
        kept.push(p);
    }
    if (kept.length === 0) return base + hash;
    return base + "?" + kept.join("&") + hash;
}

function unwrapCover(src) {
    var s = String(src === undefined || src === null ? "" : src).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (s.indexOf("data:image") === 0) return "";
    if (s.indexOf("http") === 0) return stripCoverSignature(s);
    if (s.indexOf("//") === 0) return stripCoverSignature("https:" + s);
    return stripCoverSignature(absUrl(s));
}

// Bo duoi /<so-tap>/ khoi URL trang phat de ve URL chi tiet.
function toDetailUrl(url) {
    var u = normalizeUrl(url).replace(/\/+$/, "");
    var m = u.match(/^(https?:\/\/[^\/]+\/duanju\/\d+-[^\/]+)\/\d+$/i);
    if (m) return m[1];
    return u;
}

// Tach dramaId + so tap tu URL trang phat /duanju/<id>-<slug>/<n>/.
function parsePlayUrl(url) {
    var u = normalizeUrl(url).replace(/\/+$/, "");
    var m = u.match(/\/duanju\/(\d+)-[^\/]+\/(\d+)$/i);
    if (m) return { dramaId: m[1], ep: parseInt(m[2], 10) };
    return null;
}

// Ghe so trang kieu /page/N/ vao URL danh sach (trang 1 tra URL goc).
function pageUrl(url, page) {
    var n = parseInt(page, 10);
    if (isNaN(n) || n <= 1) return url;
    var raw = String(url || "");
    var q = raw.indexOf("?");
    var pathPart = (q !== -1 ? raw.substring(0, q) : raw).replace(/\/page\/\d+\/?$/, "").replace(/\/+$/, "");
    var queryPart = q !== -1 ? raw.substring(q) : "";
    return pathPart + "/page/" + n + "/" + queryPart;
}

// Parser MOT card phim tu a.card[href^="/duanju/"].
function parseDramaCard(a) {
    if (!a) return null;
    var href = String(a.attr("href") || "");
    if (!href) return null;
    if (href.indexOf("/duanju/") !== 0 && href.indexOf("://") === -1) return null;
    var link = absUrl(href).replace(/\/+$/, "");
    if (link.indexOf("/duanju/") === -1) return null;

    var name = "";
    var h3 = safeFirst(a.select("h3"));
    if (h3 !== null) name = cleanText(h3.text());
    if (!name) name = cleanText(a.attr("data-track-item-name"));
    if (!name) {
        var img0 = safeFirst(a.select("img.p-img"));
        if (img0 !== null) name = cleanText(img0.attr("alt"));
    }
    if (!name) return null;

    var cover = "";
    var img = safeFirst(a.select("img.p-img"));
    if (img !== null) {
        cover = unwrapCover(img.attr("data-src") || img.attr("src"));
    }

    var tagParts = [];
    var flag = safeFirst(a.select(".eps-flag"));
    if (flag !== null) tagParts.push(cleanText(flag.text()));
    var meta = safeFirst(a.select(".meta"));
    if (meta !== null) {
        var mt = cleanText(meta.text());
        if (mt) tagParts.push(mt);
    }

    return {
        name: name,
        cover: cover,
        link: link,
        description: "",
        tag: tagParts.join(" · "),
        host: siteOrigin()
    };
}

// Parser ca trang danh sach: tra { items, next }.
// next: so trang ke tiep ("") = het, suy tu link /page/N/ lon nhat.
function parseListDoc(doc, currentPage) {
    var items = [];
    var seen = {};
    var cur = parseInt(currentPage, 10);
    if (isNaN(cur) || cur < 1) cur = 1;

    var cards = doc.select("a.card[href^=\"/duanju/\"]");
    var i = 0;
    for (i = 0; i < cards.size(); i++) {
        var item = parseDramaCard(cards.get(i));
        if (item && !seen[item.link]) {
            seen[item.link] = true;
            items.push(item);
        }
    }

    var maxPage = cur;
    var links = doc.select("a[href*=\"/page/\"]");
    for (i = 0; i < links.size(); i++) {
        var m = String(links.get(i).attr("href") || "").match(/\/page\/(\d+)(?:\/|\?|$)/);
        if (m) {
            var p = parseInt(m[1], 10);
            if (!isNaN(p) && p > maxPage) maxPage = p;
        }
    }

    return { items: items, next: maxPage > cur ? String(cur + 1) : "" };
}

// Doc JSON-LD TVSeries trong trang chi tiet (tra ve object hoac null).
function extractSeriesJsonLd(doc) {
    var scripts = doc.select("script[type=\"application/ld+json\"]");
    var i = 0;
    for (i = 0; i < scripts.size(); i++) {
        var raw = "";
        try { raw = String(scripts.get(i).html() || ""); } catch (e) { raw = ""; }
        if (!raw) continue;
        var parsed = null;
        try { parsed = JSON.parse(raw); } catch (e2) { parsed = null; }
        if (!parsed) continue;
        var graph = parsed["@graph"] || [parsed];
        var j = 0;
        for (j = 0; j < graph.length; j++) {
            var node = graph[j];
            if (node && node["@type"] === "TVSeries") return node;
        }
    }
    return null;
}
