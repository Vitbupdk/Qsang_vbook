function execute() {
    var names = ["sessionid", "sessionid_ss", "sid_guard", "sid_tt", "uid_tt", "uid_tt_ss", "sid_ucp_v1", "ssid_ucp_v1"];
    try {
        names.forEach(function (name) {
            var expiry = name + "=; Max-Age=0; Path=/; Secure";
            localCookie.setCookie(expiry);
            localCookie.setCookie(expiry + "; Domain=.douyin.com");
        });

        var cookies = String(localCookie.getCookie() || "").split(/;\s*/);
        if (cookies.some(function (cookie) {
            var equals = cookie.indexOf("=");
            return equals > 0 && cookie.length > equals + 1 && names.indexOf(cookie.slice(0, equals).trim()) >= 0;
        })) {
            return Response.error("VBook vẫn còn giữ cookie đăng nhập Douyin. Chưa đặt lại được phiên.");
        }
        return Response.success("Đã xóa cookie đăng nhập Douyin. Mở Trang nguồn để đăng nhập lại, sau đó tải lại tab Quan chú.");
    } catch (e) {
        return Response.error("VBook không thể đặt lại phiên Douyin.");
    }
}
