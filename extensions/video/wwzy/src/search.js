// search.js — duyet danh sach tab/the loai (ac=detail) va tim kiem (ajax/suggest).
// API provide/vod tat tim kiem wd ('暂不支持搜索'), nen tim tu khoa dung index.php/ajax/suggest
// (chi tra 1 trang toi da 20 ket qua, bo qua tham so page).
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(query, page) {
    var q = trimStr(query);
    var pg = parseInt(page, 10);
    if (isNaN(pg) || pg < 1) pg = 1;
    if (!q) return Response.success([], "");

    if (q.indexOf("/") === 0 || q.indexOf("http://") === 0 || q.indexOf("https://") === 0) {
        var basePath = toRelativePath(q);
        var r = fetchApiJson(setQueryParam(basePath, "pg", pg));
        if (!r.ok) return Response.error(r.error);
        if (r.data.code !== undefined && parseInt(r.data.code, 10) !== 1) {
            return Response.error("API trả lỗi: " + (r.data.msg || "không rõ"));
        }
        var parsed = listVodItems(r.data);
        if (parsed.rawCount > 0 && parsed.items.length === 0 && parsed.next) {
            var r2 = fetchApiJson(setQueryParam(basePath, "pg", parseInt(parsed.next, 10)));
            if (r2.ok && r2.data) parsed = listVodItems(r2.data);
        }
        return Response.success(parsed.items, parsed.next);
    }

    if (pg > 1) return Response.success([], "");
    var sr = fetchApiJson(SUGGEST_PATH + "?mid=1&wd=" + encodeURIComponent(q));
    if (!sr.ok) return Response.error(sr.error);
    if (sr.data.code !== undefined && parseInt(sr.data.code, 10) !== 1) {
        var sm = trimStr(sr.data.msg);
        if (sm && !/无|空|没有/.test(sm)) return Response.error("API tìm kiếm trả lỗi: " + sm);
    }
    var found = listSuggestItems(sr.data, pg);
    return Response.success(found.items, found.next);
}
