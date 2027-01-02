// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/home.js
// Trang chu: Watch de xuat, Video da luu, Livestream, Bang tin Video, Kenh & Page, Lich su (Rhino ES5).
load('config.js');
load('helper.js');

function execute() {
    var tabs = [
        {
            title: "Watch / Đề xuất",
            input: "watch_feed",
            script: "search.js"
        },
        {
            title: "Video đã lưu",
            input: "saved_videos",
            script: "search.js"
        },
        {
            title: "Livestream",
            input: "live_feed",
            script: "search.js"
        },
        {
            title: "Bảng tin Video",
            input: "home_feed",
            script: "search.js"
        },
        {
            title: "Kênh / Page",
            input: "saved_pages",
            script: "search.js"
        },
        {
            title: "Đã xem gần đây",
            input: "recent_history",
            script: "search.js"
        }
    ];
    return Response.success(tabs);
}
