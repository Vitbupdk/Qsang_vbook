// detail.js — thong tin chi tiet 1 video.
//
// Xpink khong co trang chi tiet rieng: moi thong tin can thiet da nam
// trong URL tong hop /v/<post>?v=<mp4>&t=<thumb>&r=<hang>&d=<ms>&w=<views>
// &s=<luu>&b=<bang> do search.js tao, nen detail.js KHONG fetch them.
// Du phong: neu URL dua vao da la link .mp4 truc tiep thi lay id video
// tu duong dan va tra thong tin toi thieu.
// Tra ve {name, author, cover, description, detail, url, type video,
// format series, ongoing false, genres (chip ve lai bang da mo)}.
//
// Tai len: file config.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('helper.js');

function execute(url) {
    var post = postFromUrl(url);
    var video = videoFromUrl(url);
    if (!post && !video) return Response.error("Không đọc được video từ URL: " + url);

    var rank = parseInt(getParam(url, "r") || "0", 10);
    if (isNaN(rank)) rank = 0;
    var durMs = parseInt(getParam(url, "d") || "0", 10);
    if (isNaN(durMs)) durMs = 0;
    var views = parseInt(getParam(url, "w") || "0", 10);
    if (isNaN(views)) views = 0;
    var saves = parseInt(getParam(url, "s") || "0", 10);
    if (isNaN(saves)) saves = 0;
    var board = getParam(url, "b") || "";
    var thumb = thumbFromUrl(url);

    var id = post || videoIdFromMp4(video);
    var name = detailName(id, rank);

    var info = "";
    var d = fmtDurationMs(durMs);
    if (d) info += "Thời lượng: " + d;
    if (views > 0) info += (info ? " · " : "") + "Lượt xem: " + fmtNum(views);
    if (saves > 0) info += (info ? " · " : "") + "Đã lưu: " + fmtNum(saves);

    var boardName = boardTitle(board);
    var desc = "Video X (Twitter) trên Xpink.";
    if (boardName) desc = "Video X (Twitter) — bảng " + boardName + " của Xpink.";

    var genres = [];
    if (boardName) {
        genres.push({ title: boardName, input: board, script: "search.js" });
    }

    var out = {
        name: name,
        author: "",
        cover: thumb,
        description: desc,
        detail: info,
        url: url,
        type: "video",
        format: "series",
        ongoing: false,
        genres: genres
    };
    if (thumb) out.referrerpolicy = "no-referrer";
    return Response.success(out);
}
