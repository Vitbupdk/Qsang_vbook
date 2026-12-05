// helper.js — ham dung chung cua extension Gimy (aigm.tv).
//
// Cac ham parse o day CHI dung selector theo cau truc da xac minh, khong
// doan ten class cua site:
//   - link phim luon dang /play/<id> (xac minh qua ket qua tim kiem va
//     trinh thu thap 05/12/2026);
//   - tieu de / anh bia / mo ta uu tien the meta og:* va JSON-LD (chuan
//     mo, site nao cung co the co), roi moi fallback sang h1 / img dau
//     trang;
//   - tap phim dang ?ep=<mua>-<tap> (xac minh: ?ep=1-6, ?ep=1-23);
//   - trang thai dang chu "更新至N集 / 全N集 / 已完結 / HD中字..." (xac
//     minh tren trang chu va trang /play/ 05/12/2026).
// Vi Cloudflare chan fetch tu VM nen DOM chi tiet cua trang /play/ (nut
// server, danh sach tap) chua doc duoc tu HTML that — parseEpisodes va
// parseServers co nhieu lop fallback, va toc.js / chap.js co duong vong
// suy ra tap tu con so "更新至N集" cua chinh site (khong phai mock: link
// tap suy ra la URL that site phuc vu theo mau ?ep= da xac minh).
// Device test (R2.5) phai xac nhan cac lop fallback nay tren Mate20X.
//
// Script phai nap file config.js, file config-helpers.js,
// file fetch-helpers.js, file rate-limit.js, file safe-first.js
// truoc file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : siteOrigin();
}

function unwrapCover(src) {
    var s = String(src === undefined || src === null ? "" : src).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (s.indexOf("http") === 0) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    if (s.indexOf("data:") === 0) return "";
    return absUrl(s);
}

// Id phim tu URL dang /play/<id> (id 11 ky tu chu/so, co the kem ?ep=).
function playIdFromUrl(url) {
    var m = String(url || "").match(/\/play\/([A-Za-z0-9_-]+)/);
    return m ? m[1] : "";
}

// Tap phim tu ?ep=<mua>-<tap> hoac ?ep=<tap>; tra {season, ep} hoac null.
function epFromUrl(url) {
    var s = String(url || "");
    var m = s.match(/[?&]ep=(\d+)-(\d+)/);
    if (m) return { season: parseInt(m[1], 10), ep: parseInt(m[2], 10) };
    var m2 = s.match(/[?&]ep=(\d+)/);
    if (m2) return { season: 1, ep: parseInt(m2[1], 10) };
    return null;
}

// So tap tu chuoi "第06集" / "第6集" / "1-6" / "Tập 6" / "EP6".
function episodeNumber(s) {
    var t = String(s || "");
    var m = t.match(/第\s*(\d+)\s*集/);
    if (m) return parseInt(m[1], 10);
    m = t.match(/(\d+)\s*-\s*(\d+)\s*$/);
    if (m) return parseInt(m[2], 10);
    m = t.match(/Tập\s*(\d+)/i);
    if (m) return parseInt(m[1], 10);
    m = t.match(/EP\s*(\d+)/i);
    if (m) return parseInt(m[1], 10);
    return 0;
}

// Ghe so trang vao URL danh sach (dung query ?page=N). Trang 1 tra URL goc.
function pageUrl(url, page) {
    var n = parseInt(page, 10);
    if (isNaN(n) || n <= 1) return url;
    var raw = String(url || "");
    var q = raw.indexOf("?");
    var pathPart = q !== -1 ? raw.substring(0, q) : raw;
    var queryPart = q !== -1 ? raw.substring(q + 1) : "";
    var params = [];
    if (queryPart) {
        var bits = queryPart.split("&");
        var i = 0;
        for (i = 0; i < bits.length; i++) {
            if (bits[i].indexOf("page=") !== 0) params.push(bits[i]);
        }
    }
    params.push("page=" + n);
    return pathPart + "?" + params.join("&");
}

// Trang thai dang chu dau tien tim thay trong text (vi du "更新至07").
function statusFromText(text) {
    var t = String(text || "");
    var pats = [
        /更新至[^\s,。]{0,12}/,
        /更新第\d+集/,
        /全\d+集/,
        /已完結/,
        /完結/,
        /\d+集全/,
        /HD中字/,
        /HD國語/,
        /HD粵語/,
        /HD/,
        /正片/
    ];
    var i = 0;
    for (i = 0; i < pats.length; i++) {
        var m = t.match(pats[i]);
        if (m) return cleanText(m[0]);
    }
    return "";
}

// So tap moi nhat tu chuoi trang thai ("更新至07" / "全26集" / "更新第04集").
function latestEpFromStatus(status) {
    var s = String(status || "");
    var m = s.match(/更新至(\d+)/);
    if (m) return parseInt(m[1], 10);
    m = s.match(/全(\d+)集/);
    if (m) return parseInt(m[1], 10);
    m = s.match(/更新第(\d+)集/);
    if (m) return parseInt(m[1], 10);
    m = s.match(/(\d+)集全/);
    if (m) return parseInt(m[1], 10);
    return 0;
}

// Parser MỘT the phim trong danh sach: nhan element <a href="/play/...">.
// Lay tieu de tu title/text/alt, anh bia tu img gan nhat (di nguoc toi da
// 3 cap cha), tag trang thai tu text cua the cha gan nhat.
function parseListCard(a) {
    var href = String(a.attr("href") || "");
    if (!href || href.indexOf("/play/") === -1) return null;
    var base = href.split("?")[0].split("#")[0];
    var link = absUrl(base).replace(/\/+$/, "");
    if (!link || playIdFromUrl(link) === "") return null;

    var name = cleanText(a.attr("title")) || cleanText(a.text());
    var cover = "";
    var img = safeFirst(a.select("img"));
    if (img !== null) {
        name = name || cleanText(img.attr("alt"));
        cover = unwrapCover(img.attr("data-src") || img.attr("data-original") || img.attr("src"));
    }
    if (!name) return null;

    // Di nguoc len the cha de tim anh bia va chu trang thai.
    var node = null;
    try { node = a.parent(); } catch (e) { node = null; }
    var depth = 0;
    var tag = "";
    while (node !== null && depth < 3) {
        if (!cover) {
            var im2 = safeFirst(node.select("img"));
            if (im2 !== null) cover = unwrapCover(im2.attr("data-src") || im2.attr("data-original") || im2.attr("src"));
        }
        if (!tag) tag = statusFromText(node.text());
        if (cover && tag) break;
        try { node = node.parent(); } catch (e2) { node = null; }
        depth++;
    }
    return {
        name: name,
        cover: cover,
        link: link,
        description: "",
        tag: tag,
        host: siteOrigin()
    };
}

// Parser ca trang danh sach (trang chu / ket qua tim kiem / chuyen muc):
// moi link /play/ la mot phim. Tra {items, next} (next "" = het trang).
function parseListDoc(doc, currentPage) {
    var items = [];
    var seen = {};
    var cur = parseInt(currentPage, 10);
    if (isNaN(cur) || cur < 1) cur = 1;

    var anchors = doc.select("a[href*=\"/play/\"]");
    var i = 0;
    for (i = 0; i < anchors.size(); i++) {
        var item = null;
        try { item = parseListCard(anchors.get(i)); } catch (e) { item = null; }
        if (item && !seen[item.link]) {
            seen[item.link] = true;
            items.push(item);
        }
    }

    var maxPage = cur;
    var links = doc.select("a[href*=\"page=\"]");
    var j = 0;
    for (j = 0; j < links.size(); j++) {
        var href = String(links.get(j).attr("href") || "");
        var m = href.match(/[?&]page=(\d+)/);
        if (m) {
            var p = parseInt(m[1], 10);
            if (!isNaN(p) && p > maxPage) maxPage = p;
        }
    }
    var next = maxPage > cur ? String(cur + 1) : "";
    return { items: items, next: next };
}

// Lay text mo ta tu JSON-LD (Movie / TVSeries / VideoObject) neu co.
function jsonLdInfo(doc) {
    var out = { name: "", cover: "", desc: "", genres: [] };
    var scripts = doc.select("script[type=application/ld+json]");
    var i = 0;
    for (i = 0; i < scripts.size(); i++) {
        var raw = "";
        try { raw = String(scripts.get(i).html() || ""); } catch (e) { raw = ""; }
        if (!raw) continue;
        var obj = null;
        try { obj = JSON.parse(raw); } catch (e2) { continue; }
        if (!obj || typeof obj !== "object") continue;
        if (obj["@graph"] && obj["@graph"] instanceof Array && obj["@graph"].length > 0) obj = obj["@graph"][0];
        var t = String(obj["@type"] || "");
        if (t.indexOf("Movie") === -1 && t.indexOf("TVSeries") === -1 && t.indexOf("VideoObject") === -1 && t.indexOf("CreativeWork") === -1) continue;
        if (obj.name) out.name = cleanText(obj.name);
        if (obj.image) {
            if (typeof obj.image === "string") out.cover = unwrapCover(obj.image);
            else if (obj.image.url) out.cover = unwrapCover(obj.image.url);
        }
        if (obj.description) out.desc = cleanText(obj.description);
        if (obj.genre) {
            if (typeof obj.genre === "string") out.genres = [cleanText(obj.genre)];
            else if (obj.genre instanceof Array) {
                var g = 0;
                for (g = 0; g < obj.genre.length; g++) out.genres.push(cleanText(obj.genre[g]));
            }
        }
        break;
    }
    return out;
}

// Parser trang chi tiet /play/<id>: ten, anh bia, mo ta, dien vien,
// trang thai, ngay cap nhat, so tap moi nhat, con cap nhat hay khong.
function parseDetailDoc(doc, url) {
    var ld = jsonLdInfo(doc);

    var name = ld.name;
    if (!name) {
        var ogTitle = safeFirst(doc.select("meta[property=og:title]"));
        if (ogTitle !== null) name = cleanText(ogTitle.attr("content"));
    }
    if (!name) {
        var h1 = safeFirst(doc.select("h1"));
        if (h1 !== null) name = cleanText(h1.text());
    }
    if (!name) {
        var titleEl = safeFirst(doc.select("title"));
        if (titleEl !== null) name = cleanText(titleEl.text());
    }
    // Bo hau to site (" - 免費線上看 - Gimy愛劇迷") va hau to tap (" 第06集").
    name = name.replace(/\s*[-|]\s*免費線上看\s*[-|]\s*Gimy愛劇迷\s*$/i, "");
    name = name.replace(/\s*[-|]\s*Gimy愛劇迷\s*$/i, "");
    if (epFromUrl(url)) name = name.replace(/\s*第\d+集\s*$/, "");

    var cover = ld.cover;
    if (!cover) {
        var ogImg = safeFirst(doc.select("meta[property=og:image]"));
        if (ogImg !== null) cover = unwrapCover(ogImg.attr("content"));
    }
    if (!cover) {
        var pics = doc.select("img[src*=\"picsu\"], img[src*=\"upload/vod\"]");
        var p0 = safeFirst(pics);
        if (p0 !== null) cover = unwrapCover(p0.attr("data-src") || p0.attr("src"));
    }
    if (!cover) {
        var im0 = safeFirst(doc.select("img"));
        if (im0 !== null) cover = unwrapCover(im0.attr("data-src") || im0.attr("src"));
    }

    var desc = ld.desc;
    if (!desc) {
        var ogDesc = safeFirst(doc.select("meta[property=og:description], meta[name=description]"));
        if (ogDesc !== null) desc = cleanText(ogDesc.attr("content"));
    }

    var bodyText = "";
    try { bodyText = cleanText(doc.text()); } catch (e) { bodyText = ""; }
    if (!desc) {
        var idx = bodyText.indexOf("簡介");
        if (idx !== -1) desc = cleanText(bodyText.substring(idx + 2, idx + 602));
    }

    var status = statusFromText(bodyText);
    var updateDate = "";
    var um = bodyText.match(/更新[：:]\s*(\d{4}-\d{2}-\d{2})/);
    if (um) updateDate = um[1];
    var cast = "";
    var cm = bodyText.match(/主演[：:]\s*([^簡]{1,120})/);
    if (cm) {
        cast = cleanText(cm[1]).replace(/\s*簡介.*$/, "");
    }

    var latest = latestEpFromStatus(status);
    var ongoing = true;
    if (status.indexOf("完結") !== -1 || status.indexOf("全") === 0) ongoing = false;
    else if (status === "HD" || status === "HD中字" || status === "HD國語" || status === "HD粵語" || status === "正片") ongoing = false;

    var detailParts = [];
    if (status) detailParts.push(status);
    if (updateDate) detailParts.push("Cập nhật: " + updateDate);
    if (latest > 0) detailParts.push("Mới nhất: tập " + latest);

    return {
        name: name,
        cover: cover,
        description: desc,
        cast: cast,
        detail: detailParts.join(" · "),
        status: status,
        updateDate: updateDate,
        latest: latest,
        ongoing: ongoing,
        genres: ld.genres
    };
}

// Parser danh sach tap tren trang /play/<id>: moi link ?ep=<mua>-<tap>
// la mot tap. Tra mang {season, ep, name, url} sap xep tang dan.
function parseEpisodes(doc, url) {
    var out = [];
    var seen = {};
    var base = String(url || "").split("?")[0].split("#")[0];
    var anchors = doc.select("a[href*=\"ep=\"]");
    var i = 0;
    for (i = 0; i < anchors.size(); i++) {
        var a = anchors.get(i);
        var href = String(a.attr("href") || "");
        var info = epFromUrl(href);
        if (!info) continue;
        var key = info.season + "-" + info.ep;
        if (seen[key]) continue;
        seen[key] = true;
        var label = cleanText(a.attr("title")) || cleanText(a.text());
        if (!label || episodeNumber(label) === 0) label = "第" + info.ep + "集";
        out.push({
            season: info.season,
            ep: info.ep,
            name: label,
            url: absUrl(href)
        });
    }
    // Du phong: nut tap dung data-ep (khong co href ?ep=).
    if (out.length === 0) {
        var btns = doc.select("[data-ep]");
        var j = 0;
        for (j = 0; j < btns.size(); j++) {
            var n = parseInt(String(btns.get(j).attr("data-ep") || ""), 10);
            if (isNaN(n) || n < 1 || seen["1-" + n]) continue;
            seen["1-" + n] = true;
            var blabel = cleanText(btns.get(j).text());
            if (!blabel) blabel = "第" + n + "集";
            out.push({ season: 1, ep: n, name: blabel, url: base + "?ep=1-" + n });
        }
    }
    out.sort(function (x, y) {
        if (x.season !== y.season) return x.season - y.season;
        return x.ep - y.ep;
    });
    return out;
}

// Parser cac server/tuyen phat tren trang xem /play/<id>?ep=...:
// nut co data-url/data-src/data-play/data-source, link .m3u8/.mp4 truc
// tiep, hoac iframe player. Tra [{label, src, kind}] (kind: link/embed).
function parseServers(doc, watchUrl) {
    var out = [];
    var seen = {};
    var els = doc.select("a[data-url], button[data-url], a[data-src], button[data-src], [data-play], [data-source]");
    var i = 0;
    for (i = 0; i < els.size(); i++) {
        var el = els.get(i);
        var src = String(el.attr("data-url") || el.attr("data-src") || el.attr("data-play") || el.attr("data-source") || "");
        if (!src || seen[src]) continue;
        seen[src] = true;
        var label = cleanText(el.attr("title")) || cleanText(el.text()) || ("Server " + (out.length + 1));
        out.push({ label: label, src: src, kind: "link" });
    }
    var media = doc.select("a[href*=\".m3u8\"], a[href*=\".mp4\"]");
    var j = 0;
    for (j = 0; j < media.size(); j++) {
        var href = String(media.get(j).attr("href") || "");
        if (!href || seen[href]) continue;
        seen[href] = true;
        out.push({ label: "Trực tiếp", src: absUrl(href), kind: "link" });
    }
    var frames = doc.select("iframe[src]");
    var k = 0;
    for (k = 0; k < frames.size(); k++) {
        var fsrc = String(frames.get(k).attr("src") || "");
        if (!fsrc || seen[fsrc]) continue;
        // Bo iframe quang cao (khong phai player): chi giu iframe cung
        // host hoac co dau hieu player (play/embed/video).
        var low = fsrc.toLowerCase();
        if (low.indexOf("play") === -1 && low.indexOf("embed") === -1 && low.indexOf("video") === -1 && low.indexOf("player") === -1) continue;
        seen[fsrc] = true;
        out.push({ label: "Player", src: absUrl(fsrc), kind: "embed" });
    }
    return out;
}
