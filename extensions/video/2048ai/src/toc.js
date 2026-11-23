// toc.js — muc luc cua 1 video. Moi video la 1 video doc lap (khong co
// tap), nen muc luc chi co 1 muc: chinh video do. URL muc kem query
// ?v=<videoUrl da encode> de chap.js lay link phat ma khong can goi lai API.
// Du lieu lay tu cache (search.js ghi truoc) hoac API chi tiet (xem file
// helper.js).
//
// Tai len: file config.js, file rate-limit.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    // Phim ngan: muc luc = danh sach tap (episodes trong chi tiet phim).
    // URL moi tap kem ?v=<videoUrl da encode> de chap.js lay link phat.
    var dramaId = dramaIdFromUrl(url);
    if (dramaId) {
        var drama = getDrama(dramaId);
        if (!drama || !drama.episodes || drama.episodes.length === 0) {
            return Response.error("Không tải được mục lục phim ngắn (máy chủ chi tiết không trả lời, thử lại sau): " + url);
        }
        var eps = drama.episodes.slice();
        eps.sort(function (a, b) { return (a.episodeNo || 0) - (b.episodeNo || 0); });
        var out = [];
        var i = 0;
        for (i = 0; i < eps.length; i++) {
            var ep = eps[i];
            if (!ep || !ep.videoUrl) continue;
            var no = ep.episodeNo || (i + 1);
            out.push({
                name: "Tập " + no,
                url: BASE_URL + "/media/short-dramas/" + dramaId + "/episodes/" + no + "?v=" + encodeURIComponent(ep.videoUrl),
                description: ep.title || formatDuration(ep.durationSec),
                lock: false,
                pay: false
            });
        }
        if (out.length === 0) return Response.error("Phim ngắn chưa có tập nào phát được: " + url);
        return Response.success(out);
    }

    var id = videoIdFromUrl(url);
    if (!id) return Response.error("Không đọc được id video từ URL: " + url);

    var item = getVideo(id);
    if (!item) return Response.error("Không tải được mục lục (máy chủ chi tiết không trả lời, thử lại sau): " + url);

    var videoUrl = item.videoUrl || "";
    if (!videoUrl) return Response.error("Video chưa có link phát: " + url);

    var desc = formatDuration(item.durationSec);
    if (item.viewCount) desc = desc ? desc + " · " + item.viewCount + " lượt xem" : item.viewCount + " lượt xem";

    return Response.success([{
        name: item.title || ("Video " + id),
        url: BASE_URL + "/media/video/" + id + "?v=" + encodeURIComponent(videoUrl),
        description: desc,
        lock: false,
        pay: false
    }]);
}
