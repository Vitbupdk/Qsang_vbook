load("config.js");

function execute(key) {
    if (key === "browser_search_note") {
        return Response.error("GHI CHÚ:\nKhông hỗ trợ tìm kiếm trong vBook.\nChỉ có thể tìm kiếm bằng trình duyệt.\nTải quá nhanh có thể bị website giới hạn.");
    }
    return Response.success(HOME_ITEMS);
}
