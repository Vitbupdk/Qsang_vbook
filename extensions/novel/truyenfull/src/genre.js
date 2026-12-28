// genre.js — 47 the loai xac minh tren truyenfull.live (2026-12-28).
// Tra danh sach tinh (khong fetch) de mo tab The Loai tuc thi va on dinh.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

var GENRE_LIST = [
    ["Tiên Hiệp", "/the-loai/tien-hiep/"],
    ["Kiếm Hiệp", "/the-loai/kiem-hiep/"],
    ["Ngôn Tình", "/the-loai/ngon-tinh/"],
    ["Đam Mỹ", "/the-loai/dam-my/"],
    ["Quan Trường", "/the-loai/quan-truong/"],
    ["Võng Du", "/the-loai/vong-du/"],
    ["Khoa Huyễn", "/the-loai/khoa-huyen/"],
    ["Hệ Thống", "/the-loai/he-thong/"],
    ["Huyền Huyễn", "/the-loai/huyen-huyen/"],
    ["Dị Giới", "/the-loai/di-gioi/"],
    ["Dị Năng", "/the-loai/di-nang/"],
    ["Quân Sự", "/the-loai/quan-su/"],
    ["Lịch Sử", "/the-loai/lich-su/"],
    ["Xuyên Không", "/the-loai/xuyen-khong/"],
    ["Xuyên Sách", "/the-loai/xuyen-sach/"],
    ["Xuyên Nhanh", "/the-loai/xuyen-nhanh/"],
    ["Trọng Sinh", "/the-loai/trong-sinh/"],
    ["Trinh Thám", "/the-loai/trinh-tham/"],
    ["Thám Hiểm", "/the-loai/tham-hiem/"],
    ["Linh Dị", "/the-loai/linh-di/"],
    ["Sắc", "/the-loai/sac/"],
    ["Ngược", "/the-loai/nguoc/"],
    ["Sủng", "/the-loai/sung/"],
    ["Cung Đấu", "/the-loai/cung-dau/"],
    ["Nữ Cường", "/the-loai/nu-cuong/"],
    ["Gia Đấu", "/the-loai/gia-dau/"],
    ["Đông Phương", "/the-loai/dong-phuong/"],
    ["Đô Thị", "/the-loai/do-thi/"],
    ["Bách Hợp", "/the-loai/bach-hop/"],
    ["Hài Hước", "/the-loai/hai-huoc/"],
    ["Điền Văn", "/the-loai/dien-van/"],
    ["Cổ Đại", "/the-loai/co-dai/"],
    ["Mạt Thế", "/the-loai/mat-the/"],
    ["Truyện Teen", "/the-loai/truyen-teen/"],
    ["Phương Tây", "/the-loai/phuong-tay/"],
    ["Nữ Phụ", "/the-loai/nu-phu/"],
    ["Light Novel", "/the-loai/light-novel/"],
    ["Việt Nam", "/the-loai/viet-nam/"],
    ["Tương Lai", "/the-loai/tuong-lai/"],
    ["Giải Trí", "/the-loai/giai-tri/"],
    ["Đoản Văn", "/the-loai/doan-van/"],
    ["Cận Đại", "/the-loai/can-dai/"],
    ["Chủ công", "/the-loai/chu-cong/"],
    ["Truyện sáng tác", "/the-loai/truyen-sang-tac/"],
    ["Review sách", "/the-loai/review-sach/"],
    ["Truyện Ngắn", "/the-loai/truyen-ngan/"],
    ["Khác", "/the-loai/khac/"]
];

function execute() {
    var base = String(BASE_URL || "https://truyenfull.live").replace(/\/+$/, "");
    var out = [];
    var i = 0;
    for (i = 0; i < GENRE_LIST.length; i++) {
        out.push({
            title: GENRE_LIST[i][0],
            input: base + GENRE_LIST[i][1],
            script: "book.js"
        });
    }
    return Response.success(out);
}
