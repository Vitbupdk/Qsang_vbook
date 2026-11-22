// toc.js — Muc luc chuong cua uTruyen (1 trang muc luc, page.js tra
// danh sach trang).
// Khoi "Danh sach chuong" phan trang ?page=N, 50 chuong/trang, tang
// dan. Phia tren con khoi "Chuong moi nhat" dung chung class link —
// cat rawHtml tu "Danh sach chuong" tro di roi moi parse de chi lay
// dung khoi muc luc. Link chuong: /truyen/<slug>/chuong/chuong-<n>,
// ten "Chuong N" trong span.truncate. Sap xep lai theo so chuong
// tang dan cho chac.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function extractChapterNumber(href, name) {
    var m = String(href || "").match(/chuong-(\d+)/);
    if (m) return parseInt(m[1], 10);
    var m2 = String(name || "").match(/Chương\s*(\d+)/i);
    if (m2) return parseInt(m2[1], 10);
    return null;
}

function execute(url) {
    var pageUrl = normalizeUrl(url).split("#")[0];
    var r = fetchUPage(pageUrl);
    if (r.error) return Response.error(r.error);

    var raw = String(r.rawHtml || "");
    var idx = raw.indexOf("Danh sách chương");
    var doc = r.doc;
    if (idx !== -1) {
        try {
            var sliced = Html.parse(raw.substring(idx));
            if (sliced) doc = sliced;
        } catch (e) {
        }
    }

    var data = [];
    var seen = {};
    var chapters = doc.select("a[href*='/chuong/chuong-']");
    for (var i = 0; i < chapters.size(); i++) {
        var chapter = chapters.get(i);
        var href = String(chapter.attr("href") || "").trim();
        if (!href) continue;
        var absoluteUrl = normalizeUrl(href);
        if (seen[absoluteUrl]) continue;
        seen[absoluteUrl] = true;

        var text = cleanText(chapter.text());
        var num = extractChapterNumber(href, text);
        var name = text;
        if (num !== null) name = "Chương " + num;
        if (!name) continue;

        data.push({
            name: name,
            url: absoluteUrl,
            description: "",
            lock: false,
            pay: false,
            host: BASE_URL,
            _num: num === null ? 0 : num
        });
    }

    if (data.length === 0) {
        return Response.error("Không tải được mục lục — truyện này chưa có chương nào.");
    }

    data.sort(function (a, b) { return a._num - b._num; });
    for (var k = 0; k < data.length; k++) {
        delete data[k]._num;
    }

    return Response.success(data);
}
