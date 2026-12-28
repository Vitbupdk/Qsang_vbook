// toc.js — muc luc chuong mot trang cua Truyen Full (truyenfull.live).
// Dung chung voi page.js: moi trang (/<slug>/ hoac /<slug>/trang-N/)
// chua toi da 50 chuong trong ul.list-chapter li a (theo thu tu tang dan).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).split("#")[0];
    var doc = fetchLiveDoc(url);
    if (!doc) return Response.error("Không tải được mục lục: " + url);

    var links = doc.select("#list-chapter ul.list-chapter li a");
    if (links.isEmpty()) links = doc.select("ul.list-chapter li a");
    if (links.isEmpty()) links = doc.select("ul.list-chapter a");

    var chapters = [];
    var seen = {};
    var i = 0;
    for (i = 0; i < links.size(); i++) {
        var el = links.get(i);
        var href = el.attr("href");
        var name = cleanText(el.text()) || cleanText(el.attr("title"));
        if (!href || !name) continue;
        var link = absUrl(href);
        if (seen[link]) continue;
        seen[link] = true;
        chapters.push({
            name: name,
            url: link,
            host: siteOrigin(),
            description: "",
            lock: false,
            pay: false
        });
    }

    if (chapters.length === 0) {
        return Response.error("Không tìm thấy chương nào trong trang mục lục: " + url);
    }

    return Response.success(chapters);
}
