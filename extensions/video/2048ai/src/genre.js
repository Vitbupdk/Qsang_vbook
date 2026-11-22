// genre.js — danh sach the loai: CHI 4 muc phim truong duoc phep
// (Anh chot 22/11). Danh sach tinh, khong fetch API categories de khong
// bao gio lot muc bi cam vao (API tra 23 muc, trong do co 黑料/偷拍/流出).
// Moi muc tro ve search.js voi input la duong dan danh sach cua API.
// Khong can nap file nao vi genre.js khong fetch gi ca.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "麻豆传媒", input: "/api/v1/videos?categoryId=9", script: "search.js" },
        { title: "麻豆原创AI", input: "/api/v1/videos?categoryId=6", script: "search.js" },
        { title: "麻豆x性吧联合原创", input: "/api/v1/videos?categoryId=10", script: "search.js" },
        { title: "AV - 中文字幕", input: "/api/v1/videos?categoryId=2", script: "search.js" }
    ]);
}
