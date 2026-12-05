// home.js — cac tab trang chu (chi tra tab tinh, KHONG fetch — quy tac 9).
// 5 bang xep hang cua Xpink: Moi nhat (/ la bang 24 gio), Tang nhanh,
// 3 ngay, Tuan, Thang. Moi tab tro ve search.js voi input la duong dan
// bang do. Khong can nap file nao vi home.js khong fetch gi ca.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Mới nhất", input: "/", script: "search.js" },
        { title: "Tăng nhanh", input: "/ranking/rising/", script: "search.js" },
        { title: "3 ngày", input: "/ranking/3days/", script: "search.js" },
        { title: "Tuần", input: "/ranking/week/", script: "search.js" },
        { title: "Tháng", input: "/ranking/month/", script: "search.js" }
    ]);
}
