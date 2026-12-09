// toc.js — muc luc chuong cua mot truyen tren XTruyen.
// Giao dien moi: nhom dau san trong DOM (#chapterGroupsWrap details.chap-group),
// cac nhom tiep theo tai qua GET /api/web/chapters?post_id=...&order=asc&slug=...
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('safe-first.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('challenge-handler.js');

function fetchWebChapters(postId, slug, volId, offset, limit) {
    if (!postId) return null;
    rateLimitDelay("xtruyen.vn");
    var apiUrl = BASE_URL + "/api/web/chapters?post_id=" + encodeURIComponent(postId) +
        "&order=asc&slug=" + encodeURIComponent(slug || "");
    var parsedVol = (volId !== null && volId !== undefined && String(volId) !== "") ? parseInt(volId, 10) : -1;
    if (!isNaN(parsedVol) && parsedVol >= 0) {
        apiUrl += "&volume_id=" + encodeURIComponent(String(parsedVol));
    } else {
        apiUrl += "&offset=" + encodeURIComponent(String(offset || "0")) +
            "&limit=" + encodeURIComponent(String(limit || "100"));
    }
    var res = null;
    try {
        res = fetch(apiUrl, { headers: { "Referer": BASE_URL + "/" } });
    } catch (e) {
        console.log("toc GET loi: " + e);
        return null;
    }
    if (!res || !res.ok) {
        console.log("toc GET HTTP " + (res ? res.status : 0) + ": " + apiUrl);
        return null;
    }
    var text = "";
    try {
        text = res.text();
    } catch (e2) {
        console.log("toc .text() loi: " + e2);
        return null;
    }
    if (isChallengeText(text)) {
        console.log("toc: trang challenge Cloudflare tu /api/web/chapters");
        return null;
    }
    var json = null;
    try {
        json = JSON.parse(text);
    } catch (e3) {
        console.log("toc JSON loi: " + e3);
        return null;
    }
    if (!json || !json.ok || !(json.items instanceof Array)) return null;
    return json.items;
}

function execute(url) {
    url = normalizeUrl(url);
    rateLimitDelay("xtruyen.vn");
    var doc = fetchDoc(url);
    if (!doc) return Response.error(formatChallengeError("XTruyện", url));

    var sec = safeFirst(doc.select("#chapterListSection"));
    var html = doc.html();
    var postId = sec ? String(sec.attr("data-post-id") || "") : "";
    if (!postId) {
        var mId = html.match(/data-post-id=["'](\d+)["']/) || html.match(/data-post=["'](\d+)["']/);
        if (mId) postId = mId[1];
    }
    var storySlug = sec ? String(sec.attr("data-slug") || "") : "";
    if (!storySlug) {
        storySlug = url.replace(BASE_URL + "/truyen/", "").replace(/\/$/, "").replace(/\/.*$/, "");
    }

    var data = [];
    var seen = {};
    function addChapter(name, href) {
        var cUrl = absUrl(href);
        var cName = cleanText(name);
        if (!cUrl || !cName || seen[cUrl]) return;
        seen[cUrl] = true;
        data.push({ name: cName, url: cUrl, host: BASE_URL });
    }

    doc.select("#chapterGroupsWrap details.chap-group, details.xt-chap-group").forEach(function (grp) {
        var links = grp.select(".chap-ul li a");
        if (grp.attr("data-loaded") === "1" && links.size() > 0) {
            links.forEach(function (a) {
                addChapter(a.text(), a.attr("href"));
            });
        } else if (postId) {
            var items = fetchWebChapters(postId, storySlug, grp.attr("data-volume-id"), grp.attr("data-offset") || "0", grp.attr("data-limit") || "100");
            if (items) {
                for (var i = 0; i < items.length; i++) {
                    var it = items[i];
                    var chHref = it.url || (it.slug ? ("/truyen/" + storySlug + "/" + it.slug + "/") : "");
                    addChapter(it.title || it.name, chHref);
                }
            }
        }
    });

    if (data.length === 0) {
        doc.select(".chap-ul li a").forEach(function (a) {
            addChapter(a.text(), a.attr("href"));
        });
    }

    if (data.length === 0 && postId) {
        var offset = 0;
        while (offset < 2000) {
            var batch = fetchWebChapters(postId, storySlug, "-1", String(offset), "100");
            if (!batch || batch.length === 0) break;
            var before = data.length;
            for (var k = 0; k < batch.length; k++) {
                var bt = batch[k];
                var bHref = bt.url || (bt.slug ? ("/truyen/" + storySlug + "/" + bt.slug + "/") : "");
                addChapter(bt.title || bt.name, bHref);
            }
            if (data.length === before || batch.length < 100) break;
            offset += 100;
        }
    }

    if (data.length === 0) return Response.error("Không đọc được mục lục (API chương không trả dữ liệu): " + url);
    return Response.success(data);
}
