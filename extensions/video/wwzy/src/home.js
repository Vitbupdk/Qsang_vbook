// home.js — tab tinh trang chu WWZY / tyyszy.com (khong fetch).
// Dung type_id danh muc con vi API ac=detail&t= cua site tra rong voi danh muc cha (1,2,3,4,54).
// Loai bo danh muc 18+ (type_id=55). Thuan Rhino ES6.
function execute() {
    return Response.success([
        { title: "Mới cập nhật", input: "/api.php/provide/vod/?ac=detail", script: "search.js" },
        { title: "Phim ngắn Đô thị", input: "/api.php/provide/vod/?ac=detail&t=69", script: "search.js" },
        { title: "Phim ngắn Ngôn tình", input: "/api.php/provide/vod/?ac=detail&t=64", script: "search.js" },
        { title: "Phim bộ TQ", input: "/api.php/provide/vod/?ac=detail&t=13", script: "search.js" },
        { title: "Phim hành động", input: "/api.php/provide/vod/?ac=detail&t=6", script: "search.js" },
        { title: "Hoạt hình TQ", input: "/api.php/provide/vod/?ac=detail&t=29", script: "search.js" },
        { title: "Hoạt hình Nhật-Hàn", input: "/api.php/provide/vod/?ac=detail&t=30", script: "search.js" },
        { title: "Show TQ", input: "/api.php/provide/vod/?ac=detail&t=25", script: "search.js" }
    ]);
}
