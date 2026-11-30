// track.js (video: buoc 2 cua chap -> track) — giai data cua server
// (duong dan .m3u8/.mp4 tuong doi cua video, tu chap.js) thanh stream
// phat duoc. Giai LUC BAM PLAY (segment co auth_key het han theo thoi
// gian nen khong duoc cache link). Chi tra type native cho .m3u8/.mp4;
// KHONG bao gio tra type "auto" (app khong sniff duoc stream, nguoi dung
// se thay loi "Khong the tai may chu nay"). Du lieu khong phai stream
// truc tiep thi bao loi ro rang bang tieng Viet.
//
// Quy tac giai (khop code web videoPlayback.js cua site):
//   .m3u8 -> /api/v1/m3u8/proxy?path=<encodeURIComponent(duong dan)> tren
//            host API (API_BASE_URL, doi host 30/11/2026 — TG-158).
//   .mp4  -> giu nguyen (tuyet doi) hoac ghep BASE_URL (tuong doi).
// Khong can Referer (probe: curl khong header van 200).
// Playlist dung HLS AES-128 — player native tu tai key; bat buoc Anh bam
// Play that tren dien thoai xac nhan hinh chay moi duoc merge.
//
// Tai len: file config.js (chi can BASE_URL, API_BASE_URL).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

// Bo dau "/" o dau duong dan; neu la URL tuyet doi thi lay phan path.
function stripToPath(u) {
    var s = String(u || "");
    if (/^https?:\/\//i.test(s)) {
        var m = s.match(/^https?:\/\/[^\/]+(\/[^?#]*)/i);
        s = m ? m[1] : s;
    }
    return s.replace(/^\/+/, "");
}

function execute(data) {
    data = String(data || "");

    // Da la URL proxy m3u8 (goi lai lan 2) — tra thang, khong proxy kep.
    if (data.indexOf("/api/v1/m3u8/proxy?path=") !== -1) {
        return Response.success({
            type: "native",
            data: data,
            host: API_BASE_URL,
            mimeType: "application/x-mpegURL",
            headers: {},
            timeSkip: []
        });
    }

    var path = stripToPath(data);

    if (/\.m3u8($|\?)/i.test(path)) {
        return Response.success({
            type: "native",
            data: API_BASE_URL + "/api/v1/m3u8/proxy?path=" + encodeURIComponent(path),
            host: API_BASE_URL,
            mimeType: "application/x-mpegURL",
            headers: {},
            timeSkip: []
        });
    }
    if (/\.mp4($|\?)/i.test(path)) {
        var mp4 = /^https?:\/\//i.test(data) ? data : BASE_URL + "/" + path;
        return Response.success({
            type: "native",
            data: mp4,
            host: BASE_URL,
            mimeType: "video/mp4",
            headers: {},
            timeSkip: []
        });
    }

    return Response.error("Không giải được link phát từ dữ liệu server.");
}
