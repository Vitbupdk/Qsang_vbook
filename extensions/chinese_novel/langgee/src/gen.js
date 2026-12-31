load('config.js');
function execute(input, page) {
    if (input === "langgee_guide") {
        return Response.error(
            "Sói xám Langgee\n"
            + "Nhập token của Langgee để đọc theo quyền VIP/SVIP/hội viên.\n"
            + "Bình luận truyện: Fanqie/Qimao. Bình luận đoạn: Fanqie, Qimao, Shuqi, Tadu, QQRead.\n"
            + "Thành viên thường sẽ có giới hạn đọc tải và có khả năng sẽ bị xóa tài khoản.\n"
            + "Tìm theo nguồn bằng tên@nguồn, ví dụ 十日终焉@fanqie hoặc 十日终焉@番茄.\n"
            + "Khi API chương lỗi kết nối, extension tự thử máy chủ dự phòng.\n"
            + "Không chia sẻ token."
        );
    }
    var currentPage = parseInt(page || "1", 10);
    if (!currentPage || currentPage < 1) currentPage = 1;
    var path = normalizeDiscoverInput(input).replace(/\{\{page\}\}/g, String(currentPage));
    var json = parseApi(apiRequest(path));
    if (!json || json.code !== 0) {
        return Response.error(errorMessage(json, "Không thể tải danh sách Langgee"));
    }
    var data = mapBooks(json.data);
    return Response.success(data, data.length ? String(currentPage + 1) : "");
}
