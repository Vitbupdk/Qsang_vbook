// genre.js — danh sach bang xep hang: dung 5 bang cua Xpink (giong cac
// tab home.js). Danh sach tinh, khong fetch. Moi muc tro ve search.js voi
// input la duong dan bang do.
// Khong can nap file nao vi genre.js khong fetch gi ca.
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
