// config.js - cau hinh goc cho Project Gutenberg (www.gutenberg.org).
// File nay duoc nap boi cac script khac, khong nap them file nao khac.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://www.gutenberg.org";

try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/^\s+|\s+$/g, "").replace(/\/+$/, "");
    }
} catch (e) {
}

function parseMirrorList(value) {
    var list = [];
    var i = 0;
    if (typeof value === "string") {
        var parts = value.split(",");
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
    for (var k = 0; k < MIRROR_LIST.length; k++) {
        if (MIRROR_LIST[k] !== BASE_URL) kept.push(MIRROR_LIST[k]);
    }
    MIRROR_LIST = kept;
})();
