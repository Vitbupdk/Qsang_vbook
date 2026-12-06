// chap.js — doc noi dung 1 chuong cua sach Project Gutenberg.
//
// Nhan 2 dang url do toc.js tra ve:
//   1. <html-url>#<neo> (vd. .../pg1342-images.html#CHAPTER_I): tai ban
//      HTML doc online, cat chuong theo neo (xem extractHtmlChapter
//      trong file helper.js). Runtime KHONG co .parent() nen khong leo
//      DOM tu neo len h2 duoc — cat bang vi tri chuoi tho thay vi
//      duyet sibling.
//   2. <txt-url>#c<so thu tu> (du phong khi sach khong co ban HTML):
//      tai lai ban text .txt.utf-8, tach chuong (xem splitChapters
//      trong file helper.js), doi text tho thanh HTML <p>.
// Tra ve noi dung HTML chuong (data) va tieu de chuong that (data2).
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
    var hashPos = String(url).indexOf("#");
    if (hashPos === -1) return Response.error("Không đọc được số chương từ URL: " + url);
    var base = String(url).slice(0, hashPos);
    var frag = String(url).slice(hashPos + 1);
    if (!base || !frag) return Response.error("Không đọc được số chương từ URL: " + url);

    // Du phong ban text: #c<so thu tu>.
    var m = frag.match(/^c(\d+)$/);
    if (m) {
        var index = parseInt(m[1], 10);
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

    // Duong chinh ban HTML: #<neo> hoac #h2idx-<so>.
    var hr = fetchHtmlText(base);
    if (!hr.ok) return Response.error(hr.error);
    var got = extractHtmlChapter(hr.text, frag);
    if (!got.ok) return Response.error(got.error);
    return Response.success(got.html, got.title);
}
