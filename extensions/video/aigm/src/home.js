// home.js — cac tab trang chu (chi tra tab tinh, KHONG fetch — quy tac 9).
// Tab duy nhat "Mới Cập Nhật" tro ve search.js voi input "/" — trang chu
// cua Gimy CHINH LA trang danh sach moi cap nhat (da xac minh qua trinh
// thu thap 05/12/2026: ~40 phim moi nhat kem trang thai, the loai, vung,
// nam, ngay cap nhat), khong phai trang gioi thieu nhu truong hop
// novels.com.tw trong quy tac 9. Cac chuyen muc khac lay qua genre.js
// (doc link nav that tren trang chu), khong doan URL chuyen muc.
// Khong can nap file nao vi home.js khong fetch gi ca.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Mới Cập Nhật", input: "/", script: "search.js" }
    ]);
}
