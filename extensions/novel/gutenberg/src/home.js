// home.js — cac tab trang chu cua Project Gutenberg.
//
// Tab TINH, khong fetch (quy tac nha 9): app chay tab dau tien ngay khi mo
// extension, fetch o day loi se chan ca trang chu. Moi tab tro ve list.js
// voi input la duong dan danh sach cua Gutenberg (list.js tu tai + phan
// trang bang start_index).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Tải nhiều nhất", input: "/ebooks/search/?sort_order=downloads", script: "list.js" },
        { title: "Mới phát hành", input: "/ebooks/search/?sort_order=release_date", script: "list.js" },
        { title: "Tên A–Z", input: "/ebooks/search/?sort_order=title", script: "list.js" }
    ]);
}
