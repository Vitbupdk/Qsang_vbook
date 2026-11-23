// chap.js (video: buoc 1 cua chap -> track) — liet ke server phat cua
// 1 video. Chi co 1 server duy nhat: link .m3u8/.mp4 tuong doi cua video
// (lay tu query ?v= trong URL muc luc do toc.js dat; neu khong co thi doc
// lai tu cache/API chi tiet). data la duong dan goc, track.js se giai ra
// proxy m3u8 luc bam Play (link CDN co auth_key het han theo thoi gian).
//
// Tai len: file config.js, file rate-limit.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    var videoUrl = videoUrlFromChapterUrl(url);
    if (!videoUrl) {
        // Phim ngan: doc lai videoUrl cua tap tu chi tiet phim (cache/API).
        var dramaId = dramaIdFromUrl(url);
        if (dramaId) {
            var drama = getDrama(dramaId);
            var no = episodeNoFromUrl(url);
            if (drama && drama.episodes) {
                var i = 0;
                for (i = 0; i < drama.episodes.length; i++) {
                    if ((drama.episodes[i].episodeNo || 0) === no) {
                        videoUrl = drama.episodes[i].videoUrl || "";
                        break;
                    }
                }
            }
        }
    }
    if (!videoUrl) {
        var id = videoIdFromUrl(url);
        if (id) {
            var item = getVideo(id);
            if (item) videoUrl = item.videoUrl || "";
        }
    }
    if (!videoUrl) return Response.error("Video chưa có link phát: " + url);

    return Response.success([{ title: "Server chính", data: videoUrl }]);
}
