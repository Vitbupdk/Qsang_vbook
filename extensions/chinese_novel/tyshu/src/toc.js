// toc.js — Muc luc chuong cua tyshu.cc (nam ngay tren trang chi tiet,
// khong phan trang — khong can page.js).
// Khoi muc luc: ol#list-ol li > h3 > a[href$=".html"], ten chuong o
// thuoc tinh title va text (vd "第一章"), tang dan. Kiem chung
// 2026-11-23: truyen mau /ys/12118/ co 85 chuong.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    var pageUrl = normalizeUrl(url).split("#")[0].split("?")[0];
    var r = fetchTyDoc(pageUrl);
    if (r.error) return Response.error(r.error);

    var data = [];
    var seen = {};
    var chapters = r.doc.select("ol#list-ol li a[href]");
    for (var i = 0; i < chapters.size(); i++) {
        var chapter = chapters.get(i);
        var href = String(chapter.attr("href") || "").trim();
        if (!href) continue;
        if (href.indexOf(".html") === -1) continue;
        var absoluteUrl = normalizeUrl(href);
        if (seen[absoluteUrl]) continue;
        seen[absoluteUrl] = true;

        var name = cleanText(chapter.attr("title") || "");
        if (!name) name = cleanText(chapter.text());
        if (!name) continue;

        data.push({
            name: name,
            url: absoluteUrl,
            description: "",
            lock: false,
            pay: false,
            host: BASE_URL
        });
    }

    if (data.length === 0) {
        return Response.error("Không tải được mục lục — truyện này chưa có chương nào.");
    }

    return Response.success(data);
}
