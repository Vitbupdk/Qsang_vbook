// chap.js — danh sach anh mot chuong MangaDex qua API at-home.
// URL vao: https://mangadex.org/chapter/<uuid> (url tu toc.js).
// API: GET /at-home/server/<chapterId> -> { baseUrl, chapter: { hash, data[] } }
// URL anh = baseUrl + "/data/" + hash + "/" + ten file (ban chat luong day du).
// Anh tren mang MangaDex@Home tai duoc ca khi co va khong co Referer
// (kiem chung live 2026-11-22) nen tra URL tran, khong can referrerpolicy.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

function execute(url) {
    url = normalizeUrl(url);
    var id = mdxIdFromUrl(url, "chapter");
    if (!id) return Response.error("Không đọc được mã chương từ URL: " + url);

    var data = mdxGet("/at-home/server/" + id);
    if (!data || !data.baseUrl || !data.chapter || !data.chapter.hash) {
        return Response.error("Không tải được danh sách ảnh chương từ MangaDex: " + url);
    }

    var files = data.chapter.data || [];
    var saverFiles = data.chapter.dataSaver || [];
    var images = [];
    for (var i = 0; i < files.length; i++) {
        var img = { link: data.baseUrl + "/data/" + data.chapter.hash + "/" + files[i] };
        if (saverFiles[i]) {
            img.fallback = [data.baseUrl + "/data-saver/" + data.chapter.hash + "/" + saverFiles[i]];
        }
        images.push(img);
    }

    if (images.length === 0) return Response.error("Chương không có ảnh (có thể là chương nguồn ngoài): " + url);
    return Response.success(images);
}
