// helper.js — ham phu cua extension Truyen Full (truyenfull.live).
//
// Cau truc truyenfull.live (kiem chung 2026-12-28):
//   - Dong truyen: .list-truyen .row (27 truyen/trang):
//     h3.truyen-title a (ten + link), img.cover (anh bia),
//     span.author (tac gia), div.col-xs-2 a (chuong moi nhat).
//   - Phan trang danh sach/the loai/tac gia: /trang-N/.
//   - Tim kiem: /tim-kiem/?tukhoa=<kw> va /tim-kiem/?tukhoa=<kw>&page=N.
//   - Chi tiet: /<slug>/, trang muc luc N: /<slug>/trang-N/.
//   - Chuong: /<slug>/chuong-N/.
//
// File nay duoc nap sau config.js, config-helpers.js, fetch-helpers.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

function selectFirst(parent, selector) {
    if (!parent) return null;
    var els = parent.select(selector);
    if (!els || els.isEmpty()) return null;
    return els.first();
}

// Tai HTML truc tiep cho truyenfull.live.
// Khong dung isChallengeDoc() cua fetch-helpers.js vi moi trang that cua
// truyenfull.live deu nhung widget cf-turnstile trong modal dang nhap an
// (#modalAuth), gay bao dong gia challenge Cloudflare. Chi kiem tra
// interstitial that qua header cf-mitigated hoac tieu de trang challenge.
function isRealInterstitial(doc) {
    if (!doc) return true;
    var title = "";
    try { title = String(doc.select("title").text() || ""); } catch (e) { title = ""; }
    if (/just a moment/i.test(title)) return true;
    if (title.indexOf("Chờ một chút") !== -1) return true;
    if (title.indexOf("Attention Required") !== -1) return true;
    return false;
}

function fetchLiveDoc(url) {
    var attempt = 0;
    for (attempt = 0; attempt < 3; attempt++) {
        try {
            var res = fetch(url, { headers: defaultHeaders(BASE_URL + "/") });
            if (res && res.ok) {
                var mitigated = null;
                try {
                    if (res.headers) {
                        mitigated = res.headers["cf-mitigated"] || res.headers["Cf-Mitigated"] || null;
                    }
                } catch (e0) {
                }
                if (mitigated && String(mitigated).toLowerCase().indexOf("challenge") !== -1) {
                    console.log("fetchLiveDoc: cf-mitigated challenge: " + url);
                    return null;
                }
                var raw = String(res.text());
                if (!raw) return null;
                var doc = Html.parse(raw);
                if (!doc || isRealInterstitial(doc)) {
                    console.log("fetchLiveDoc: interstitial page: " + url);
                    return null;
                }
                return doc;
            }
            var status = res ? res.status : 0;
            console.log("fetchLiveDoc HTTP " + status + " lan " + (attempt + 1) + ": " + url);
            if (status === 429) {
                sleepMs(retryAfterMs(res, attempt));
                continue;
            }
            break;
        } catch (e) {
            console.log("fetchLiveDoc loi lan " + (attempt + 1) + ": " + e);
            sleepMs(500 * (attempt + 1));
        }
    }
    return null;
}

// Ghe so trang vao URL danh sach (/trang-N/) hoac tim kiem (&page=N).
function listPageUrl(baseUrl, page) {
    var n = parseInt(page, 10);
    if (isNaN(n) || n < 1) n = 1;
    var clean = String(baseUrl || "").split("#")[0];
    if (n === 1) return clean;
    if (clean.indexOf("?") !== -1) {
        if (/[?&]page=\d+/.test(clean)) {
            return clean.replace(/([?&]page=)\d+/, "$1" + n);
        }
        return clean + "&page=" + n;
    }
    var path = clean.replace(/\/trang-\d+\/?$/, "").replace(/\/+$/, "");
    return path + "/trang-" + n + "/";
}

// Giu nguyen CDN host (vd static.truyenfull.live) cho anh bia, khong viet lai
// host ve BASE_URL nhu absUrl() (absUrl strip subdomain static.).
function absCoverUrl(href) {
    if (!href) return "";
    var u = String(href).replace(/^\s+|\s+$/g, "");
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (/^https?:\/\//i.test(u)) return u.replace(/^http:\/\//i, "https://");
    if (u.charAt(0) === "/") return siteOrigin() + u;
    return siteOrigin() + "/" + u;
}

// Parse mot dong truyen trong .list-truyen .row.
function parseBookRow(row) {
    var titleEl = selectFirst(row, "h3.truyen-title a");
    if (!titleEl) return null;
    var href = titleEl.attr("href");
    var name = cleanText(titleEl.text()) || cleanText(titleEl.attr("title"));
    if (!href || !name) return null;

    var img = selectFirst(row, "img.cover");
    var cover = "";
    if (img) {
        cover = absCoverUrl(img.attr("src") || img.attr("data-src") || "");
    }

    var authorEl = selectFirst(row, "span.author");
    var author = authorEl ? cleanText(authorEl.text()) : "";

    var latestEl = selectFirst(row, "div.col-xs-2 a");
    var tag = latestEl ? cleanText(latestEl.text()) : "";

    return {
        name: name,
        cover: cover,
        link: absUrl(href),
        description: author,
        tag: tag,
        host: siteOrigin()
    };
}

// Parse trang danh sach / the loai / tim kiem va tinh so trang ke.
function parseListPage(doc, currentPage) {
    var items = [];
    var seen = {};
    var cur = parseInt(currentPage, 10);
    if (isNaN(cur) || cur < 1) cur = 1;

    var rows = doc.select(".list-truyen .row");
    var i = 0;
    for (i = 0; i < rows.size(); i++) {
        var item = parseBookRow(rows.get(i));
        if (item && !seen[item.link]) {
            seen[item.link] = true;
            items.push(item);
        }
    }

    var maxPage = cur;
    var pagLinks = doc.select("ul.pagination a[href]");
    if (pagLinks.isEmpty()) pagLinks = doc.select("a[href]");
    for (i = 0; i < pagLinks.size(); i++) {
        var href = String(pagLinks.get(i).attr("href") || "");
        var m = href.match(/\/trang-(\d+)\/?/);
        if (!m) m = href.match(/[?&]page=(\d+)/);
        if (m) {
            var p = parseInt(m[1], 10);
            if (!isNaN(p) && p > maxPage) maxPage = p;
        }
    }

    return { items: items, next: maxPage > cur ? String(cur + 1) : "" };
}
