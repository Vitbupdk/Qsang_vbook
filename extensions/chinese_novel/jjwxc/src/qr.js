load("auth.js");
load("qr_common.js");
load("crypto.js");

function button(name, input) {
    return {name: name, action: {type: "explore", name: name, script: "qr.js", input: input}};
}

function panel(title, text, items) {
    return Response.success([{id: "account", type: "chip", title: title, subtitle: text, items: items}]);
}

function account(message) {
    var manual = !!jjManualToken();
    var saved = !!localStorage.getItem(jjQrKey);
    var title = manual ? "Đang ưu tiên token nhập tay" : saved ? "Đã lưu phiên QR" : "Đăng nhập bằng ứng dụng JJWXC";
    var items = [];
    if (!manual) items.push(button(saved ? "Quét lại" : "Tạo mã QR", "start"));
    if (saved) items.push(button("Đăng xuất QR", "logout"));
    if (manual) items.push(button("Kiểm tra lại", "account"));
    return panel(message || title, manual ? "Xóa token trong cấu hình nếu muốn dùng QR." :
        "VBook lưu token trên máy sau khi xác nhận. Token có thể nằm trong bản sao lưu. Không chia sẻ mã QR.", items);
}

function execute(input) {
    if (input === "logout") {
        return panel("Đăng xuất QR trên máy này?", "Token nhập tay vẫn được giữ nguyên.",
            [button("Xác nhận đăng xuất", "remove"), button("Quay lại", "account")]);
    }
    if (input === "remove") {
        cacheStorage.removeItem("jjwxc.qr.pending");
        localStorage.removeItem(jjQrKey);
        return account("Đã đăng xuất QR trên máy này.");
    }
    if (input === "start" && !jjManualToken()) return startQr();
    var match = /^(check|cancel):(\d+)$/.exec(String(input || ""));
    if (!match) return account();
    var p = pending(match[2]);
    if (!p) return account("Mã đã hết hạn hoặc đã được sử dụng.");
    if (match[1] === "cancel") {
        cacheStorage.removeItem("jjwxc.qr.pending");
        return account("Đã hủy mã QR.");
    }
    if (jjManualToken()) return account();
    return checkQr(p);
}

function startQr() {
    cacheStorage.removeItem("jjwxc.qr.pending");
    var r = fetch(api + "scanCodeLogin?versionCode=467", {headers: headers(), timeout: 12000});
    var data;
    try { if (r.ok) data = r.json().data; } catch (e) {}
    if (!data || !data.jjreader_key || !data.device_key) return account("JJWXC chưa cấp mã. Hãy thử lại.");
    var id = String(Date.now());
    cacheStorage.setItem("jjwxc.qr.pending", JSON.stringify({start: id, reader: data.jjreader_key, device: data.device_key}));
    var check = button("Đã quét · Kiểm tra", "check:" + id);
    return Response.success([
        {id: "scan", type: "banner", items: [{
            name: " ", cover: "https://android.jjwxc.com/?qrtest=" + id + "#script=qr_cover.js", action: check.action
        }]},
        {id: "confirm", type: "chip", title: "Mở JJWXC → 我的 → 扫码",
            subtitle: "Quét và xác nhận trong 2 phút. Quay lại đây để lưu phiên đăng nhập.",
            items: [check, button("Hủy", "cancel:" + id)]}
    ]);
}

function checkQr(p) {
    var h = headers();
    h["Content-Type"] = "application/octet-stream";
    var body = CryptoJS.DES.encrypt(JSON.stringify({versionCode: "467", jjreader_key: p.reader, device_key: p.device}),
        CryptoJS.enc.Utf8.parse("KW8Dvm2N"), {iv: CryptoJS.enc.Utf8.parse("1ae2c94b")}).toString();
    var r = fetch(api + "checkJjreaderLogin", {method: "POST", headers: h, body: body, timeout: 12000});
    var data;
    try { if (r.ok) data = r.json().data; } catch (e) {}
    if (!pending(p.start)) return account("Mã đã hết hạn hoặc đã được thay thế.");
    if (!data || typeof data.token !== "string" || !data.token.trim()) {
        return panel(r.ok ? "Chưa nhận được xác nhận" : "Không kết nối được JJWXC",
            "Xác nhận trong ứng dụng JJWXC rồi kiểm tra lại.",
            [button("Kiểm tra lại", "check:" + p.start), button("Tạo mã mới", "start"), button("Hủy", "cancel:" + p.start)]);
    }
    try {
        localStorage.setItem(jjQrKey, data.token.trim(), true);
        if (String(localStorage.getItem(jjQrKey)) !== data.token.trim()) return account("Không lưu được phiên đăng nhập.");
    } catch (e) { return account("Không lưu được phiên đăng nhập."); }
    cacheStorage.removeItem("jjwxc.qr.pending");
    return account("Đăng nhập thành công. Quay lại và tải lại kệ truyện.");
}
