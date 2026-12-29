// home.js — cac tab trang chu (chi tra tab tinh, KHONG fetch — quy tac 9).
// 23 tab video Viet hoa (4 muc phim truong xep truoc) + 1 tab Phim ngan.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Ma Đậu Truyền Thông", input: "/api/v1/videos?categoryId=9", script: "search.js" },
        { title: "Ma Đậu AI Gốc", input: "/api/v1/videos?categoryId=6", script: "search.js" },
        { title: "Ma Đậu x Tính Ba", input: "/api/v1/videos?categoryId=10", script: "search.js" },
        { title: "AV - Phụ Đề Trung", input: "/api/v1/videos?categoryId=2", script: "search.js" },
        { title: "Tự Quay Nội Địa (Mới)", input: "/api/v1/videos?categoryId=1", script: "search.js" },
        { title: "Thám Hoa Đại Thần", input: "/api/v1/videos?categoryId=4", script: "search.js" },
        { title: "91 Đại Thần", input: "/api/v1/videos?categoryId=7", script: "search.js" },
        { title: "AV - Không Che", input: "/api/v1/videos?categoryId=8", script: "search.js" },
        { title: "Thiếu Nữ Thanh Thuần", input: "/api/v1/videos?categoryId=13", script: "search.js" },
        { title: "BDSM Nặng Đô", input: "/api/v1/videos?categoryId=14", script: "search.js" },
        { title: "Livestream Trực Tiếp", input: "/api/v1/videos?categoryId=15", script: "search.js" },
        { title: "Hotgirl Streamer", input: "/api/v1/videos?categoryId=16", script: "search.js" },
        { title: "Mị Hắc", input: "/api/v1/videos?categoryId=17", script: "search.js" },
        { title: "Thiếu Nữ Bạch Hổ", input: "/api/v1/videos?categoryId=18", script: "search.js" },
        { title: "Scandal Hóng Biến", input: "/api/v1/videos?categoryId=19", script: "search.js" },
        { title: "Quay Lén Crack", input: "/api/v1/videos?categoryId=20", script: "search.js" },
        { title: "Tương Phản Dâm Đãng", input: "/api/v1/videos?categoryId=21", script: "search.js" },
        { title: "Em Gái Non Bạch Hổ", input: "/api/v1/videos?categoryId=22", script: "search.js" },
        { title: "Gia Đình", input: "/api/v1/videos?categoryId=23", script: "search.js" },
        { title: "Quý Cô Ngoại Tình", input: "/api/v1/videos?categoryId=24", script: "search.js" },
        { title: "Sáng Tạo 18+ Mạng", input: "/api/v1/videos?categoryId=25", script: "search.js" },
        { title: "Cập Nhật Hàng Ngày", input: "/api/v1/videos?categoryId=27", script: "search.js" },
        { title: "Chuyên Mục World Cup", input: "/api/v1/videos?categoryId=28", script: "search.js" },
        { title: "Phim ngắn", input: "/api/v1/short-dramas?productId=1&sortBy=heat", script: "search.js" }
    ]);
}
