// config.js — cau hinh domain va mirror cho Gimy (gimyai.tw, mirror chinh thuc thay aigm.tv).
// Khong hardcode domain trong cac script xu ly.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
var BASE_URL = "https://gimyai.tw";
var MIRRORS = [
    "https://gimyai.tw",
    "https://aigm.tv"
];

try {
    if (typeof DOMAIN !== "undefined" && DOMAIN) {
        var d = String(DOMAIN).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
        if (d.indexOf("http") === 0) BASE_URL = d;
    }
} catch (e) {
}

try {
    if (typeof CONFIG_URL !== "undefined" && CONFIG_URL) {
        var c = String(CONFIG_URL).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
        if (c.indexOf("http") === 0) BASE_URL = c;
    }
} catch (e2) {
}
