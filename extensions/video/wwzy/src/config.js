// config.js — cau hinh domain va mirror cho WWZY / tyyszy.com.
// wwzy.tv chuyen huong 301 ve tyyszy.com; mac dinh dung host live tyyszy.com.
// Neu nguoi dung chon wwzy.tv trong DOMAIN, tyyszy.com duoc tu dong them lam
// mirror du phong de failover khi wwzy.tv tra HTML thay vi JSON API.
// Khong nap them file nao khac o day. Thuan Rhino ES6 (var/function).

var DEFAULT_BASE_URL = "https://tyyszy.com";
var BASE_URL = DEFAULT_BASE_URL;

try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN);
    }
} catch (e) {
}

try {
    if (CONFIG_URL) {
        BASE_URL = String(CONFIG_URL);
    }
} catch (e) {
}

BASE_URL = String(BASE_URL || DEFAULT_BASE_URL).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
if (!BASE_URL) BASE_URL = DEFAULT_BASE_URL;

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
    if (value && typeof value.length === "number") {
        for (i = 0; i < value.length; i++) {
            var v = String(value[i]).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
            if (v) list.push(v);
        }
        return list;
    }
    return list;
}

var MIRROR_LIST = [];

try {
    if (MIRRORS) {
        var injected = parseMirrorList(MIRRORS);
        if (injected.length > 0) MIRROR_LIST = injected;
    }
} catch (e) {
}

(function () {
    var kept = [];
    var seen = {};
    seen[BASE_URL] = true;
    var k = 0;
    for (k = 0; k < MIRROR_LIST.length; k++) {
        var m = MIRROR_LIST[k];
        if (m && !seen[m]) {
            seen[m] = true;
            kept.push(m);
        }
    }
    if (BASE_URL !== DEFAULT_BASE_URL && !seen[DEFAULT_BASE_URL]) {
        kept.push(DEFAULT_BASE_URL);
    }
    MIRROR_LIST = kept;
})();
