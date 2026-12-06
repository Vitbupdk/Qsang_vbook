// toc.js — muc luc chuong cua mot sach Project Gutenberg.
//
// Duong chinh (T78): ban HTML "Read online" cua sach (link
// /cache/epub/<so>/pg<so>-images.html tren trang chi tiet, du phong
// /files/<so>/<so>-h/<so>-h.htm): lap cac <h2> chuong bang selector CSS
// (xem parseHtmlToc trong file helper.js), moi chuong tra url dang
// <html-url>#<neo> de chap.js cat dung chuong do.
// Du phong: sach khong co ban HTML thi tach muc luc tu ban text
// .txt.utf-8 (xem splitChapters trong file helper.js), url dang
// <txt-url>#c<so thu tu> nhu ban T67.
//
// Nap file: config.js, config-helpers.js, fetch-helpers.js,
// rate-limit.js, safe-first.js, helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

// Tim link ban HTML doc online tren trang chi tiet: uu tien
// "-images.html" (ban day du hinh minh hoa), sau do "-h.htm".
function findHtmlUrl(doc) {
    var links = doc.select("a[href*='-images.html']");
    var i = 0;
    for (i = 0; i < links.size(); i++) {
        var href = links.get(i).attr("href");
        if (!href) continue;
        if (href.indexOf("/cache/epub/") !== -1 || href.indexOf("/files/") !== -1) {
            return absUrl(href);
        }
    }
    var htmLinks = doc.select("a[href*='-h.htm']");
    for (i = 0; i < htmLinks.size(); i++) {
        var href2 = htmLinks.get(i).attr("href");
        if (!href2) continue;
        if (href2.indexOf("/files/") !== -1) return absUrl(href2);
    }
    return "";
}

function execute(url) {
    url = normalizeUrl(url);
    var id = gutenbergId(url);
    if (!id) return Response.error("Không đọc được mã sách Gutenberg từ URL: " + url);

    rateLimitDelay("www.gutenberg.org");
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được trang sách: " + url);

    var htmlUrl = findHtmlUrl(doc);
    if (htmlUrl) {
        var htmlDoc = fetchDoc(htmlUrl);
        if (htmlDoc) {
            var chapters = parseHtmlToc(htmlDoc, htmlUrl);
            if (chapters.length > 0) return Response.success(chapters);
        }
    }

    var r = fetchTxt(id);
    if (!r.ok) return Response.error(r.error);

    var txtChapters = splitChapters(r.text);
    if (txtChapters.length === 0) return Response.error("Không tách được mục lục (sách có thể không có bản text): " + url);

    var out = [];
    var i = 0;
    for (i = 0; i < txtChapters.length; i++) {
        out.push({
            name: txtChapters[i].title,
            url: txtUrl(id) + "#c" + i,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(out);
}
