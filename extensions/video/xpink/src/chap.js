// chap.js (video: buoc 1 cua chap -> track) — liet ke server phat cua
// 1 video. Chi co 1 server duy nhat: link .mp4 truc tiep cua video
// (lay tu query ?v= trong URL muc luc do toc.js dat; neu khong co thi
// URL muc luc da la .mp4). data la link .mp4 tuyet doi, track.js se phat
// thang Native luc bam Play.
//
// Tai len: file config.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('helper.js');

function execute(url) {
    var video = videoFromUrl(url);
    if (!video) return Response.error("Video chưa có link phát: " + url);

    return Response.success([{ title: "Server chính", data: video }]);
}
