// toc.js — muc luc cua 1 video. Moi video la 1 video doc lap (khong co
// tap), nen muc luc chi co 1 muc: chinh video do. URL muc giu nguyen URL
// chi tiet tong hop (da kem ?v=<mp4>) de chap.js lay link phat ma khong
// can goi lai site.
//
// Tai len: file config.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('helper.js');

function execute(url) {
    var post = postFromUrl(url);
    var video = videoFromUrl(url);
    if (!video) return Response.error("Video chưa có link phát: " + url);

    var rank = parseInt(getParam(url, "r") || "0", 10);
    if (isNaN(rank)) rank = 0;
    var durMs = parseInt(getParam(url, "d") || "0", 10);
    if (isNaN(durMs)) durMs = 0;
    var id = post || videoIdFromMp4(video);

    return Response.success([{
        name: detailName(id, rank),
        url: url,
        description: fmtDurationMs(durMs),
        lock: false,
        pay: false
    }]);
}
