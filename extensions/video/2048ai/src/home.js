// home.js — cac tab trang chu (chi tra tab tinh, KHONG fetch — quy tac 9).
// 4 tab video = dung 4 muc phim truong duoc phep (Anh chot 22/11) + 1 tab
// Phim ngan (short-dramas, Anh duyet them 23/11); moi tab tro ve search.js
// voi input la duong dan danh sach cua API.
// Khong can nap file nao vi home.js khong fetch gi ca.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "麻豆传媒", input: "/api/v1/videos?categoryId=9", script: "search.js" },
        { title: "麻豆原创AI", input: "/api/v1/videos?categoryId=6", script: "search.js" },
        { title: "麻豆x性吧联合原创", input: "/api/v1/videos?categoryId=10", script: "search.js" },
        { title: "AV - 中文字幕", input: "/api/v1/videos?categoryId=2", script: "search.js" },
        { title: "Phim ngắn", input: "/api/v1/short-dramas?productId=1&sortBy=heat", script: "search.js" }
    ]);
}
