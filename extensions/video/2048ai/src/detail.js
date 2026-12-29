// detail.js — thong tin chi tiet 1 video.
// Du lieu lay tu cache localStorage do search.js ghi truoc (luong thuong);
// neu cache trong thi goi API chi tiet /api/v1/videos/<id> (co timeout
// 8 giay — endpoint nay treo tu VM nen chi la du phong).
// Tra ve {name, author, cover, description, detail, url, type video,
// format series, ongoing false, genres (chip chuyen muc -> search.js)}.
//
// Tai len: file config.js, file rate-limit.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    // Phim ngan: URL /media/short-dramas/<id> — chi tiet rieng (kem episodes
    // trong cache de toc.js dung lai, khong goi API lan hai).
    var dramaId = dramaIdFromUrl(url);
    if (dramaId) {
        var drama = getDrama(dramaId);
        if (!drama) return Response.error("Không tải được thông tin phim ngắn (máy chủ chi tiết không trả lời, thử lại sau): " + url);
        var dinfo = "";
        if (drama.episodeCount) dinfo += drama.episodeCount + " tập";
        if (drama.rating) dinfo += (dinfo ? " · " : "") + "★ " + drama.rating;
        if (drama.heatCount) dinfo += (dinfo ? " · " : "") + "Độ hot: " + drama.heatCount;
        if (drama.publishedAt) dinfo += (dinfo ? " · " : "") + "Đăng: " + String(drama.publishedAt).substring(0, 10);
        return Response.success({
            name: drama.title || ("Phim ngắn " + dramaId),
            author: "",
            cover: coverUrl(drama.coverUrl),
            description: drama.description || "",
            detail: dinfo,
            url: BASE_URL + "/media/short-dramas/" + dramaId,
            type: "video",
            format: "series",
            ongoing: false,
            genres: [{ title: "Phim ngắn", input: "/api/v1/short-dramas?productId=1&sortBy=heat", script: "search.js" }]
        });
    }

    var id = videoIdFromUrl(url);
    if (!id) return Response.error("Không đọc được id video từ URL: " + url);

    var item = getVideo(id);
    if (!item) return Response.error("Không tải được thông tin video (máy chủ chi tiết không trả lời, thử lại sau): " + url);

    var catLabel = (item.categoryId && CAT_NAMES[item.categoryId]) ? CAT_NAMES[item.categoryId] : (item.categoryName || "");
    var genres = [];
    if (item.categoryId && ALLOWED_CATS[item.categoryId]) {
        genres.push({ title: catLabel, input: "/api/v1/videos?categoryId=" + item.categoryId, script: "search.js" });
    }

    var info = "";
    if (catLabel) info += "Chuyên mục: " + catLabel;
    var dur = formatDuration(item.durationSec);
    if (dur) info += (info ? " · " : "") + "Thời lượng: " + dur;
    if (item.viewCount) info += (info ? " · " : "") + "Lượt xem: " + item.viewCount;
    if (item.likeCount) info += (info ? " · " : "") + "Thích: " + item.likeCount;
    if (item.publishedAt) info += (info ? " · " : "") + "Đăng: " + String(item.publishedAt).substring(0, 10);

    return Response.success({
        name: item.title || ("Video " + id),
        author: item.authorName || "",
        cover: coverUrl(item.coverUrl),
        description: item.description || "",
        detail: info,
        url: BASE_URL + "/media/video/" + id,
        type: "video",
        format: "series",
        ongoing: false,
        genres: genres
    });
}
