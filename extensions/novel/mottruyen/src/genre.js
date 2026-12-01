// genre.js — danh sach the loai tu API mottruyen.app.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute() {
    var url = API_BASE + "/api/v1/categories";
    var res = mtFetchJson(url);
    if (!res.ok) return Response.error(res.error);

    var list = (res.data instanceof Array) ? res.data : [];
    var genres = [];
    var seen = {};
    var i = 0;
    for (i = 0; i < list.length; i++) {
        var c = list[i];
        if (!c || !c.id || !c.name) continue;
        var id = String(c.id);
        if (seen[id]) continue;
        seen[id] = true;
        genres.push({
            title: cleanText(c.name),
            input: "category:" + id,
            script: "book.js"
        });
    }

    if (genres.length === 0) {
        return Response.error("Không đọc được danh sách thể loại từ Mọt Truyện.");
    }
    return Response.success(genres);
}
