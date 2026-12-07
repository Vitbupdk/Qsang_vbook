// genre.js — danh sach the loai con tu API MacCMS ac=list.
// Loai danh muc cha (tra list rong tren ac=detail&t=) va danh muc NSFW (type_id=55).
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute() {
    var r = fetchApiJson(API_PATH + "?ac=list&t=99999");
    if (!r.ok || !r.data || !r.data["class"] || !r.data["class"].length) {
        r = fetchApiJson(API_PATH + "?ac=list&pg=1");
    }
    if (!r.ok) return Response.error(r.error);

    var classes = r.data && r.data["class"];
    if (!classes || typeof classes.length !== "number") {
        return Response.error("Không đọc được danh sách thể loại từ API WWZY.");
    }

    var genres = [];
    var i = 0;
    for (i = 0; i < classes.length; i++) {
        var c = classes[i];
        if (!c || c.type_id === undefined || c.type_id === null) continue;
        var tid = String(c.type_id);
        var name = trimStr(c.type_name);
        if (!tid || !name) continue;
        if (PARENT_TYPE_IDS[tid]) continue;
        if (isNsfwCategory(tid, "", name)) continue;
        genres.push({
            title: name,
            input: API_PATH + "?ac=detail&t=" + tid,
            script: "search.js"
        });
    }

    if (genres.length === 0) {
        return Response.error("Danh sách thể loại trống (API có thể đã thay đổi).");
    }
    return Response.success(genres);
}
