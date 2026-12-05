// track.js (video: buoc 2 cua chap -> track) — giai data cua server
// (link .mp4 tuyet doi video.twimg.com, tu chap.js) thanh stream phat
// duoc. Chi tra type native cho .mp4; du lieu khong phai stream truc tiep
// thi bao loi ro rang bang tieng Viet.
// Link mp4 cua CDN mo cong khai (probe: HEAD khong header van 200,
// Content-Type video/mp4) nen khong can Referer.
//
// Tai len: file config.js (chi can BASE_URL).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

function execute(data) {
    data = String(data || "");

    if (data.indexOf(".mp4") !== -1) {
        return Response.success({
            type: "native",
            data: data,
            host: BASE_URL,
            mimeType: "video/mp4",
            headers: {},
            timeSkip: []
        });
    }

    return Response.error("Không giải được link phát từ dữ liệu server.");
}
