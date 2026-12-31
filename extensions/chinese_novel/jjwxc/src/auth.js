function jjManualToken() {
    var value = typeof JJWXC_TOKEN !== "undefined" ? String(JJWXC_TOKEN || "").trim() : "";
    if (!value) {
        try { value = String(localConfig.getItem("JJWXC_TOKEN") || "").trim(); } catch (e) {}
    }
    if (value) return value;
    if (typeof token !== "undefined" && token) value = String(token).trim();
    if (!value) {
        try { value = String(Map("token") || "").trim(); } catch (e) {}
    }
    return /^\d+_[A-Za-z0-9]{16,}$/.test(value) ? value : "";
}

var jjQrKey = "jjwxc.qr.token";

function jjToken() {
    return jjManualToken() || String(localStorage.getItem(jjQrKey) || "");
}

function jjLoginError(expired) {
    if (expired && jjManualToken()) return Response.error("Token không hợp lệ hoặc hết hạn. Cập nhật token trong cấu hình hoặc xóa để dùng QR.");
    return Response.error(expired ? "Phiên đã hết hạn. Mở Đăng nhập QR để quét lại." :
        "Chọn Đăng nhập QR hoặc nhập token JJWXC trong cấu hình.");
}

function jjSignedHeaders(headers, value) {
    if (value) {
        headers.readerid = value.split("_")[0];
        headers.sign = buildHeaderSign(value, Math.floor(new Date().getTime() / 1000));
    }
    return headers;
}

function buildHeaderSign(token, unixSeconds) {
    var key = CryptoJS.enc.Utf8.parse("KW8Dvm2N");
    var iv = CryptoJS.enc.Utf8.parse("1ae2c94b");
    return CryptoJS.DES.encrypt('{"token":"' + token + '","time":' + unixSeconds + "}", key, {
        iv: iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
    }).toString();
}
