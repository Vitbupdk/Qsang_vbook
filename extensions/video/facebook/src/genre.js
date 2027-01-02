// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/genre.js
// The loai / Kham pha: Bo suu tap Da luu cua tai khoan + Livestream + 11 chu de Video (Rhino ES5).
load('config.js');
load('helper.js');

function execute() {
    var genres = [];

    // 1. Livestream dang phat
    genres.push({
        title: "🔴 Livestream đang phát",
        input: "live_feed",
        script: "search.js"
    });

    // 2. Bo suu tap Da luu cua chinh nguoi dung tren Facebook (VD: Phim, Nhac, Game, AI...)
    var cols = fetchSavedCollections();
    var i = 0;
    for (i = 0; i < cols.length; i++) {
        genres.push({
            title: "📁 Đã lưu: " + cols[i].title,
            input: "saved_col:" + cols[i].id,
            script: "search.js"
        });
    }

    // 3. Cac chu de phan loai Video (Phim, Nhac, Kham pha, Ky thu, Hoat hinh, Hai, The thao, Game, Am thuc, Cong nghe)
    for (i = 0; i < FB_VIDEO_TOPICS.length; i++) {
        genres.push({
            title: FB_VIDEO_TOPICS[i].title,
            input: "topic:" + FB_VIDEO_TOPICS[i].key,
            script: "search.js"
        });
    }

    return Response.success(genres);
}
