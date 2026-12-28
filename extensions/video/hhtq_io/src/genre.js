// genre.js — danh sach the loai / danh muc tren Hoat Hinh Thuyet Minh (hoathinhthuyetminh.cc).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

function execute() {
    return Response.success([
        { title: "Hoạt Hình", input: "/hoat-hinh", script: "search.js" },
        { title: "Tu Tiên", input: "/tu-tien", script: "search.js" },
        { title: "Huyền Huyễn", input: "/huyen-huyen", script: "search.js" },
        { title: "Xuyên Không", input: "/xuyen-khong", script: "search.js" },
        { title: "Kiếm Hiệp", input: "/kiem-hiep", script: "search.js" },
        { title: "Trùng Sinh", input: "/trung-sinh", script: "search.js" },
        { title: "Hài Hước", input: "/hai-huoc", script: "search.js" },
        { title: "Hành Động", input: "/hanh-dong", script: "search.js" },
        { title: "Trung Quốc", input: "/country/trung-quoc", script: "search.js" },
        { title: "Đang Chiếu", input: "/status/ongoing", script: "search.js" },
        { title: "Hoàn Thành", input: "/completed", script: "search.js" },
        { title: "Xem Nhiều Nhất", input: "/most-viewed", script: "search.js" },
        { title: "Phim Chiếu Rạp", input: "/theater-movie", script: "search.js" },
        { title: "Phim Lẻ", input: "/movies", script: "search.js" }
    ]);
}
