// chap.js — doc noi dung 1 chuong cua sach Project Gutenberg.
//
// Nhan url dang <txt-url>#c<so thu tu> do toc.js tra ve: tai lai ban text
// .txt.utf-8, tach chuong (xem splitChapters trong file helper.js),
// doi text tho cua chuong do thanh HTML <p> (data) va tra tieu de chuong
// that lam data2 (thay ten chuong trong muc luc).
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

function execute(url) {
    url = url || "";
    var m = String(url).match(/#c(\d+)$/);
    if (!m) return Response.error("Không đọc được số chương từ URL: " + url);
    var index = parseInt(m[1], 10);
    var base = String(url).replace(/#c\d+$/, "");
    var id = gutenbergId(base);
    if (!id) return Response.error("Không đọc được mã sách Gutenberg từ URL: " + url);

    var r = fetchTxt(id);
    if (!r.ok) return Response.error(r.error);

    var chapters = splitChapters(r.text);
    if (index < 0 || index >= chapters.length) {
        return Response.error("Không có chương số " + index + " (sách có " + chapters.length + " chương)");
    }
    var ch = chapters[index];
    var html = chapterHtml(ch.body);
    if (!html) return Response.error("Chương trống: " + ch.title);
    return Response.success(html, ch.title);
}
