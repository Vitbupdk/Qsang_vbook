// page.js — tra danh sach cac trang muc luc cua truyen tren truyenfull.live.
// Doc input#total-page[value] (moi trang 50 chuong; vd total-page=4 ->
// /<slug>/, /<slug>/trang-2/, /<slug>/trang-3/, /<slug>/trang-4/).
// Fallback quet link /trang-N/ trong ul.pagination neu thieu #total-page.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).split("#")[0].split("?")[0];
    var base = url.replace(/\/trang-\d+\/?$/, "").replace(/\/+$/, "");
    var page1Url = base + "/";

    var doc = fetchLiveDoc(page1Url);
    if (!doc) return Response.error("Không tải được danh sách trang mục lục: " + page1Url);

    var totalPage = 1;
    var totalEl = selectFirst(doc, "#total-page");
    if (totalEl) {
        var parsed = parseInt(String(totalEl.attr("value") || "").trim(), 10);
        if (!isNaN(parsed) && parsed > 1) totalPage = parsed;
    }

    if (totalPage <= 1) {
        var pagLinks = doc.select("ul.pagination a[href]");
        var i = 0;
        for (i = 0; i < pagLinks.size(); i++) {
            var href = String(pagLinks.get(i).attr("href") || "");
            var m = href.match(/\/trang-(\d+)\/?/);
            if (m) {
                var p = parseInt(m[1], 10);
                if (!isNaN(p) && p > totalPage) totalPage = p;
            }
        }
    }

    var pages = [];
    var idx = 1;
    for (idx = 1; idx <= totalPage; idx++) {
        if (idx === 1) {
            pages.push(page1Url);
        } else {
            pages.push(base + "/trang-" + idx + "/");
        }
    }

    return Response.success(pages);
}
