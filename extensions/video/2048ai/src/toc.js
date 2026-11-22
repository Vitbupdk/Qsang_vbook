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
