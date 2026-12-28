// home.js — cac tab danh muc chinh cua Hoat Hinh Thuyet Minh (hoathinhthuyetminh.cc).
// Tab tinh, khong fetch (quy tac 6.9).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

function execute() {
    return Response.success([
        { title: "Mới Cập Nhật", input: "/", script: "search.js" },
        { title: "Xem Nhiều Nhất", input: "/most-viewed", script: "search.js" },
        { title: "Tập Mới Cập Nhật", input: "/last-update", script: "search.js" },
        { title: "Hoàn Thành", input: "/completed", script: "search.js" },
        { title: "Phim Bộ", input: "/tv-series", script: "search.js" },
        { title: "Phim Chiếu Rạp", input: "/theater-movie", script: "search.js" }
    ]);
}
