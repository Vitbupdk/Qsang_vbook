// genre.js - danh sach the loai / bookshelf that tu Project Gutenberg.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute() {
    var url = BASE_URL + "/ebooks/categories";
    var r = pgFetchText(url);
    if (!r.ok) return Response.error(pgErr("Không tải được danh mục thể loại", r, url));

    var doc = Html.parse(r.text);
    var genres = [];
    var seen = {};
    pgEach(doc.select("#content a[href], .page_content a[href]"), function (a) {
        var href = String(a.attr("href") || "");
        var title = pgTrim(a.text());
        if (!href || !title) return;
        var path = href.replace(/^https?:\/\/[^\/]+/i, "");
        if (!/^\/ebooks\/(bookshelf\/[^\/?#]+|subject\/\d+|search\/\?)/.test(path)) return;
        var full = absUrl(path);
        if (seen[full]) return;
        seen[full] = true;
        genres.push({ title: title, input: full, script: "book.js" });
    });

    if (genres.length === 0) {
        return Response.error("Không tìm thấy thể loại nào trên trang danh mục: " + url);
    }
    return Response.success(genres);
}
