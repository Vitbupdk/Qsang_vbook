// toc.js — muc luc chuong cua mot sach Project Gutenberg.
//
// Gutenberg khong co trang muc luc HTML rieng: muc luc duoc tach tu ban
// text .txt.utf-8 (xem splitChapters trong file helper.js). Moi chuong
// tra ve url dang <txt-url>#c<so thu tu> de chap.js tai lai ban text va
// cat dung chuong do (ban text ~0,5-1 MB, tai lai 1 lan moi chuong).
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
    url = normalizeUrl(url);
    var id = gutenbergId(url);
    if (!id) return Response.error("Không đọc được mã sách Gutenberg từ URL: " + url);

    var r = fetchTxt(id);
    if (!r.ok) return Response.error(r.error);

    var chapters = splitChapters(r.text);
    if (chapters.length === 0) return Response.error("Không tách được mục lục (sách có thể không có bản text): " + url);

    var out = [];
    var i = 0;
    for (i = 0; i < chapters.length; i++) {
        out.push({
            name: chapters[i].title,
            url: txtUrl(id) + "#c" + i,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(out);
}
