// toc.js — muc luc chuong tu file JS tinh /files/book/scripts/{burl}/catalog.js.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var burl = fkExtractBurl(url);
    if (!burl) {
        return Response.error("Không xác định được mã truyện (burl) từ URL: " + url);
    }

    var catalogUrl = siteOrigin() + "/files/book/scripts/" + burl + "/catalog.js";
    var res = fkFetchText(catalogUrl, url);
    if (!res.ok) return Response.error(res.error);

    var raw = String(res.text || "").replace(/^\s+|\s+$/g, "");
    raw = raw.replace(/^(?:var|let|const)\s+chapterList\s*=\s*/i, "");
    raw = raw.replace(/;\s*$/, "");

    var data = null;
    try {
        data = JSON.parse(raw);
    } catch (e) {
        return Response.error("Không phân tích được catalog.js của truyện (" + burl + ").");
    }

    var vols = (data && data.bookVolumeList instanceof Array) ? data.bookVolumeList : [];
    var chapters = [];
    var seen = {};
    var multiVol = vols.length > 1;
    var vi = 0;

    for (vi = 0; vi < vols.length; vi++) {
        var vol = vols[vi];
        if (!vol || !(vol.bookChapterList instanceof Array)) continue;
        var volName = vol.volume_name ? cleanText(vol.volume_name) : "";
        var list = vol.bookChapterList;
        var ci = 0;
        for (ci = 0; ci < list.length; ci++) {
            var ch = list[ci];
            if (!ch || ch.id === undefined || ch.id === null) continue;
            var cid = String(ch.id);
            if (seen[cid]) continue;
            seen[cid] = true;

            var cname = cleanText(ch.chapter_name || ("Chương " + cid));
            if (multiVol && volName && volName !== "目录") {
                cname = "[" + volName + "] " + cname;
            }
            chapters.push({
                name: cname,
                url: "/read/" + burl + "/" + cid + ".html",
                host: siteOrigin()
            });
        }
    }

    if (chapters.length === 0) {
        return Response.error("Mục lục rỗng từ catalog.js: " + catalogUrl);
    }
    return Response.success(chapters);
}
