// detail.js — chi tiet phim tu API MacCMS ac=detail&ids=<id>.
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    var id = extractVodId(url);
    if (!id) return Response.error("Không đọc được mã phim từ URL: " + url);

    var r = fetchVodById(id);
    if (!r.ok) return Response.error(r.error);
    var v = r.vod;

    if (isNsfwCategory(v.type_id, v.type_id_1, v.type_name)) {
        return Response.error("Nội dung thuộc danh mục 18+ đã bị ẩn khỏi catalog chung.");
    }

    var genres = [];
    var tid = v.type_id !== undefined && v.type_id !== null ? String(v.type_id) : "";
    var tname = trimStr(v.type_name);
    if (tid && tname && !PARENT_TYPE_IDS[tid]) {
        genres.push({
            title: tname,
            input: API_PATH + "?ac=detail&t=" + tid,
            script: "search.js"
        });
    }

    var remarks = trimStr(v.vod_remarks);
    var director = trimStr(v.vod_director);
    var actor = trimStr(v.vod_actor);
    var info = [];
    if (tname) info.push("Thể loại: " + tname);
    if (remarks) info.push("Trạng thái: " + remarks);
    if (trimStr(v.vod_year)) info.push("Năm: " + trimStr(v.vod_year));
    if (trimStr(v.vod_area)) info.push("Khu vực: " + trimStr(v.vod_area));
    if (trimStr(v.vod_lang)) info.push("Ngôn ngữ: " + trimStr(v.vod_lang));
    if (trimStr(v.vod_duration)) info.push("Thời lượng: " + trimStr(v.vod_duration));
    var dbScore = parseFloat(v.vod_douban_score);
    var vScore = parseFloat(v.vod_score);
    if (!isNaN(dbScore) && dbScore > 0) {
        info.push("Douban: " + dbScore);
    } else if (!isNaN(vScore) && vScore > 0) {
        info.push("Điểm: " + vScore);
    }
    if (director && actor) info.push("Diễn viên: " + actor);
    if (trimStr(v.vod_time)) info.push("Cập nhật: " + trimStr(v.vod_time));

    var isEnd = parseInt(v.vod_isend, 10) === 1 || /完结|全集|已完|正片|HD|BD|1080P|4K/i.test(remarks);
    var desc = trimStr(v.vod_content) || trimStr(v.vod_blurb) || trimStr(v.vod_sub);

    return Response.success({
        name: trimStr(v.vod_name) || ("ID " + id),
        author: director || actor || "",
        cover: normalizeCover(v.vod_pic),
        description: desc,
        detail: info.join(" | "),
        url: detailUrlForId(id),
        type: "video",
        format: "series",
        ongoing: !isEnd,
        genres: genres
    });
}
