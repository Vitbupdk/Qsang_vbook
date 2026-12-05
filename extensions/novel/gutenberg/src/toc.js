// toc.js - muc luc chuong tach tu ban HTML doc online cua Project Gutenberg.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(url) {
    var id = pgExtractId(url);
    if (!id) return Response.error("Không xác định được mã sách Gutenberg từ URL: " + url);

    var loaded = pgLoadBookHtml(id);
    if (!loaded.ok) {
        return Response.error(pgErr("Không tải được nội dung sách để tách mục lục", loaded, BASE_URL + "/ebooks/" + id));
    }

    var list = pgExtractChapters(loaded.text, loaded.isText, id, -1);
    if (!list || list.length === 0) {
        return Response.error("Không tách được mục lục sách (có thể sách chỉ có bản audio): " + url);
    }

    var chapBase = BASE_URL + "/ebooks/" + id + ".html.images";
    var chapters = [];
    for (var i = 0; i < list.length; i++) {
        chapters.push({
            name: list[i].name,
            url: chapBase + "?pgchap=" + i,
            description: "",
            lock: false,
            pay: false
        });
    }
    return Response.success(chapters);
}
