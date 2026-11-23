// search.js — tim kiem theo tu khoa + script danh sach cho tab home/genre
// va muc explore dong. Hai nhanh:
// - query bat dau bang "/" -> duong dan API (tab home/genre/explore truyen
//   vao, vd "/manga?order[followedCount]=desc&...").
// - nguoc lai -> tu khoa: /manga?title=<q>, chi lay truyen co ban dich
//   tieng Viet va co chuong doc duoc.
// Phan trang bang limit/offset cua API; token trang ke tiep la so trang.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

var PAGE_SIZE = 20;
var LIST_FILTER = "&availableTranslatedLanguage[]=vi&hasAvailableChapters=true&contentRating[]=safe&contentRating[]=suggestive";

function execute(query, page) {
    query = query || "";
    var pageNum = parseInt(page, 10);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    var offset = (pageNum - 1) * PAGE_SIZE;

    var path = "";
    if (query.indexOf("/") === 0) {
        path = query;
    } else {
        path = "/manga?title=" + encodeURIComponent(query) + LIST_FILTER + "&order[relevance]=desc";
    }
    path += (path.indexOf("?") === -1 ? "?" : "&") +
        "includes[]=cover_art&includes[]=author&limit=" + PAGE_SIZE + "&offset=" + offset;

    var data = mdxGet(path);
    if (!data || !data.data) return Response.error("Không tải được kết quả từ MangaDex: " + (query || "danh sách"));

    var items = [];
    for (var i = 0; i < data.data.length; i++) {
        var item = mdxItem(data.data[i]);
        if (item.name && item.link) items.push(item);
    }

    var total = typeof data.total === "number" ? data.total : items.length;
    var next = (offset + PAGE_SIZE < total) ? String(pageNum + 1) : "";
    return Response.success(items, next);
}
