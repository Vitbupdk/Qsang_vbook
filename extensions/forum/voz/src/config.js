// config.js — cau hinh goc cua extension VOZ Forum.
//
// BASE_URL mac dinh la domain chinh; nguoi dung doi domain trong cai dat
// (config DOMAIN trong plugin.json) thi gia tri do se override qua bien
// DOMAIN duoc app inject. Ca hai phep override deu nam trong try/catch:
// neu app khong inject bien do thi BASE_URL mac dinh van dung duoc.
//
// MIRRORS: danh sach mirror theo thu tu uu tien, app inject tu config
// MIRRORS trong plugin.json duoi dang CHUOI cach nhau bang dau phay.
// Chu y: DOMAIN / MIRRORS la bien do app inject — chi duoc THAM CHIEU
// trong try/catch, KHONG duoc khai bao var trung ten (se xung dot voi
// bien inject). Ten noi bo dung o day la MIRROR_LIST.
//
// LUU Y load(): file nay duoc load() boi cac script khac, nen KHONG duoc
// load() them file nao khac o day.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://voz.vn";

try {
    if (DOMAIN) {
        BASE_URL = DOMAIN;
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

// Danh sach mirror mac dinh (khop voi config MIRRORS trong plugin.json).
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

// Viet lai host cua URL nhan vao (mirror cu / www / khong www) ve BASE_URL,
// giu nguyen path/query. Goi dau tien trong moi execute(url) nhan URL tu app.
function normalizeUrl(url) {
    return url.replace(/^(?:https?:\/\/)?(?:[^@\n]+@)?(?:www\.)?([^:\/\n?]+)/img, BASE_URL);
}

// Dua href tuong doi ve URL tuyet doi (dung BASE_URL). Neu href da tuyet
// doi thi giu nguyen; href rong thi tra "".
function toAbs(href) {
    if (!href) return "";
    if (href.indexOf("http") === 0) return href;
    if (href.indexOf("/") === 0) return BASE_URL + href;
    return BASE_URL + "/" + href;
}

// --- Tuy bien tab Trang chu qua settings.js (ref: Darkrai9x/vbook-extensions voz) ---
var NO_TAB = "Không";
var TAB_SLOTS = 8;
var BOARDS_CACHE_KEY = "voz_boards_v1";
var BOARDS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

var FIXED_TABS = [
    { title: "Mới nhất", input: "/whats-new/posts/", script: "list.js" },
    { title: "Chuyện trò linh tinh", input: "/f/chuyen-tro-linh-tinhtm.17/", script: "list.js" },
    { title: "Nóng", input: "/feeds/hot", script: "list.js" },
    { title: "Thịnh hành", input: "/feeds/trending", script: "list.js" },
    { title: "Mới", input: "/feeds/new", script: "list.js" }
];

function isFixedTabLabel(label) {
    var s = String(label || "");
    for (var i = 0; i < FIXED_TABS.length; i++) {
        if (FIXED_TABS[i].title === s) return true;
    }
    return false;
}

function loadBoards(forceRefresh) {
    if (!forceRefresh) {
        try {
            if (typeof cacheStorage !== "undefined" && cacheStorage && typeof cacheStorage.getItem === "function") {
                var cachedRaw = cacheStorage.getItem(BOARDS_CACHE_KEY);
                if (cachedRaw) {
                    var cached = JSON.parse(cachedRaw);
                    if (cached && Array.isArray(cached.boards) && (Date.now() - (cached.ts || 0)) < BOARDS_CACHE_TTL_MS) {
                        return cached.boards;
                    }
                }
            }
        } catch (eCache) { }
    }

    var res = null;
    try {
        res = fetch(BASE_URL + "/");
    } catch (eFetch) {
        return null;
    }
    if (!res || !res.ok) return null;
    var doc = res.html();
    var boards = [];
    var seen = {};
    doc.select(".node--forum").forEach(function (el) {
        var a = el.select(".node-title a").first();
        if (!a) return;
        var href = a.attr("href");
        var name = String(a.text() || "").replace(/^\s+|\s+$/g, "");
        if (!href || !name || seen[href]) return;
        seen[href] = true;
        var m = href.match(/\.(\d+)\/?$/);
        boards.push({
            id: m ? m[1] : href,
            name: name,
            href: href
        });
    });

    if (boards.length > 0) {
        try {
            if (typeof cacheStorage !== "undefined" && cacheStorage && typeof cacheStorage.setItem === "function") {
                cacheStorage.setItem(BOARDS_CACHE_KEY, JSON.stringify({ ts: Date.now(), boards: boards }));
            }
        } catch (eSave) { }
    }
    return boards;
}

function boardLabel(b, boards) {
    var dup = false;
    for (var i = 0; i < boards.length; i++) {
        if (boards[i].name === b.name && boards[i].id !== b.id) {
            dup = true;
            break;
        }
    }
    return dup ? (b.name + " (#" + b.id + ")") : b.name;
}

function tabCatalog(boards) {
    var list = [];
    var i;
    for (i = 0; i < FIXED_TABS.length; i++) {
        list.push({
            label: FIXED_TABS[i].title,
            title: FIXED_TABS[i].title,
            input: FIXED_TABS[i].input,
            script: FIXED_TABS[i].script
        });
    }
    var arr = Array.isArray(boards) ? boards : [];
    for (i = 0; i < arr.length; i++) {
        var lbl = boardLabel(arr[i], arr);
        list.push({
            label: lbl,
            title: arr[i].name,
            input: arr[i].href,
            script: "list.js"
        });
    }
    return list;
}

function slotDefault(index) {
    if (index === 1) return FIXED_TABS[0].title;
    if (index === 2) return FIXED_TABS[1].title;
    return NO_TAB;
}

function slotValue(index) {
    var def = slotDefault(index);
    try {
        if (typeof localConfig !== "undefined" && localConfig && typeof localConfig.getItem === "function") {
            var val = localConfig.getItem("home_tab_" + index, def);
            if (val === null || val === undefined || val === "") return def;
            return String(val);
        }
    } catch (e) { }
    return def;
}
