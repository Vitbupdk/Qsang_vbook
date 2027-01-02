function execute() {
    return Response.success([
        {
            id: "muse",
            name: "[Muse Trans Pro] Muse AI + Đậu Co-processor",
            description: "Engine chính qua tài khoản Muse Trans (Lai 2 pha + 19 thể loại + tự xoay side chat + Đậu vá Hán 0đ).",
            isNetworkRequired: true
        },
        {
            id: "dau:tu",
            name: "[Đậu Offline] Tự chọn theo truyện",
            description: "Dự phòng 0 đồng thuần offline, tự nhận cổ trang hay hiện đại.",
            isNetworkRequired: false
        },
        {
            id: "dau:co",
            name: "[Đậu Offline] Cổ trang / Tiên hiệp (Hachimi2)",
            description: "Thuần offline, xưng hô ta, ngươi, hắn, nàng.",
            isNetworkRequired: false
        },
        {
            id: "dau:nay",
            name: "[Đậu Offline] Hiện đại / Đô thị (MoxhiMT)",
            description: "Thuần offline, xưng hô anh, em, cô ấy tùy câu.",
            isNetworkRequired: false
        }
    ]);
}
