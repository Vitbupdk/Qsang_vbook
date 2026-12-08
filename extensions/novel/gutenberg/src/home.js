// home.js — cac tab trang chu cua Project Gutenberg.
//
// Tab TINH, khong fetch (quy tac nha 9): app chay tab dau tien ngay khi mo
// extension, fetch o day loi se chan ca trang chu. Moi tab tro ve list.js
// voi input la duong dan danh sach cua Gutenberg (list.js tu tai + phan
// trang bang start_index).
//   Phổ biến: sap xep theo luot tai (sort_order=downloads).
//   Mới nhất: sap xep theo ngay phat hanh (sort_order=release_date).
//   Tiểu thuyết: lop LoCC PZ "Fiction and juvenile belles lettres"
//     (locc=pz; kiem chung live 2026-12-06: 25 sach/trang, mo dau la
//     Pride and Prejudice, Frankenstein, Moby Dick; phan trang bang
//     <link rel="next"> start_index nhu cac tab kia). Ke "General
//     Fiction" (/ebooks/bookshelf/411) chi co 2 sach nen khong dung.
//   Khoa học viễn tưởng: ke sach "Science Fiction" (/ebooks/bookshelf/68;
//     kiem chung live 2026-12-09: 25 sach/trang, >125 sach, mo dau la
//     The Time Machine, The war of the worlds, Twenty Thousand Leagues
//     under the Sea; phan trang bang <link rel="next"> start_index).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Phổ biến", input: "/ebooks/search/?sort_order=downloads", script: "list.js" },
        { title: "Mới nhất", input: "/ebooks/search/?sort_order=release_date", script: "list.js" },
        { title: "Tiểu thuyết", input: "/ebooks/search/?locc=pz", script: "list.js" },
        { title: "Khoa học viễn tưởng", input: "/ebooks/bookshelf/68", script: "list.js" }
    ]);
}
