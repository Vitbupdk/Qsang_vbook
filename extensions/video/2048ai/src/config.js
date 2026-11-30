// config.js — cau hinh goc cua extension 2048 AI.
//
// Nguon: API JSON cong khai https://mdaiapi.2346dv1m.work/api/v1 (khong can
// dang nhap), site hien thi https://madouai.xyz/media/ (SPA Vue, cung mot
// vo o 2048ai.vip). API doi host ngay 30/11/2026 (TG-158): host cu
// madouai.xyz/api/v1 chi tra trang SPA, khong tra JSON nua.
// BASE_URL la host HIEN THI (ghep link /media/...); API_BASE_URL la host
// API (moi loi goi /api/v1/...). Khong doi BASE_URL thang sang host API
// moi — host API khong phuc vu trang media (tra 401).
// Nguoi dung doi domain hien thi trong cai dat (config DOMAIN trong
// plugin.json) thi gia tri do se override qua bien DOMAIN duoc app inject;
// API host doi qua bien API_HOST (de trong = mac dinh). CONFIG_URL (neu co
// trong plugin.json) override sau cung (chi host hien thi). Ca ba phep
// override deu nam trong try/catch: neu app khong inject bien do thi gia
// tri mac dinh van dung duoc.
//
// MIRRORS: API nay khong co mirror drop-in nen MIRROR_LIST mac dinh rong.
// Neu app inject MIRRORS thi van ton trong danh sach do.
// Luu y nap file: file nay duoc nap boi cac script khac, nen KHONG duoc
// nap them file nao khac o day.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://madouai.xyz";

// Host API tach rieng khoi host hien thi (TG-158 30/11/2026).
var API_BASE_URL = "https://mdaiapi.2346dv1m.work";

try {
    if (API_HOST) {
        API_BASE_URL = API_HOST;
    }
} catch (e) {
}

try {
    if (DOMAIN) {
        BASE_URL = DOMAIN;
    }
} catch (e) {
}

try {
    if (CONFIG_URL) {
        BASE_URL = CONFIG_URL;
    }
} catch (e) {
}

// Tach chuoi mirror cach nhau bang dau phay (hoac mang co san) thanh mang
// cac base URL sach (bo khoang trang va dau "/" cuoi).
function parseMirrorList(value) {
    var list = [];
    var parts = [];
    var i = 0;
    if (typeof value === "string") {
        parts = value.split(",");
        for (i = 0; i < parts.length; i++) {
            var u = parts[i].replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (u) list.push(u);
        }
        return list;
    }
    if (value instanceof Array) {
        for (i = 0; i < value.length; i++) {
            var v = String(value[i]).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (v) list.push(v);
        }
        return list;
    }
    return list;
}

// Danh sach mirror mac dinh: rong (khong co mirror drop-in cho API nay).
var MIRROR_LIST = [];

try {
    if (MIRRORS) {
        var injected = parseMirrorList(MIRRORS);
        if (injected.length > 0) MIRROR_LIST = injected;
    }
} catch (e) {
}

// BASE_URL khong bao gio nam trong danh sach mirror (tranh thu lap chinh no).
(function () {
    var kept = [];
    var k = 0;
    for (k = 0; k < MIRROR_LIST.length; k++) {
        if (MIRROR_LIST[k] !== BASE_URL) kept.push(MIRROR_LIST[k]);
    }
    MIRROR_LIST = kept;
})();
