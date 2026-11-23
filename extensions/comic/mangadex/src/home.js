// home.js — cac tab trang chu (tinh, khong fetch). Moi tab co input la
// duong dan API; app goi search.js voi input do (xem search.js).
// Chi liet ke truyen co ban dich tieng Viet va co chuong doc duoc, muc
// noi dung safe + suggestive (khong dua noi dung NSFW vao danh sach chung).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    var filter = "&availableTranslatedLanguage[]=vi&hasAvailableChapters=true&contentRating[]=safe&contentRating[]=suggestive";
    return Response.success([
        { title: "Mới cập nhật", input: "/manga?order[latestUploadedChapter]=desc" + filter, script: "search.js" },
        { title: "Theo dõi nhiều", input: "/manga?order[followedCount]=desc" + filter, script: "search.js" },
        { title: "Đánh giá cao", input: "/manga?order[rating]=desc" + filter, script: "search.js" },
        { title: "Truyện mới", input: "/manga?order[createdAt]=desc" + filter, script: "search.js" },
        { title: "Đang phát hành", input: "/manga?status[]=ongoing&order[followedCount]=desc" + filter, script: "search.js" },
        { title: "Hoàn thành", input: "/manga?status[]=completed&order[followedCount]=desc" + filter, script: "search.js" }
    ]);
}
