// genre.js — danh muc the loai co ban cua Zing Audio.
function execute() {
    return Response.success([
        { title: "Tiên Hiệp", input: "/tien-hiep", script: "search.js" },
        { title: "Huyền Huyễn", input: "/huyen-huyen", script: "search.js" },
        { title: "Đô Thị", input: "/do-thi", script: "search.js" },
        { title: "Ngôn Tình", input: "/ngon-tinh", script: "search.js" },
        { title: "Kiếm Hiệp", input: "/kiem-hiep", script: "search.js" },
        { title: "Kinh Dị", input: "/kinh-di", script: "search.js" },
        { title: "Truyện Ma", input: "/truyen-ma", script: "search.js" },
        { title: "Lịch Sử", input: "/lich-su", script: "search.js" }
    ]);
}
