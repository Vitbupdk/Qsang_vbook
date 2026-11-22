// config.js — cau hinh goc + helper API cua extension MangaDex.
//
// MangaDex co API JSON cong khai tai api.mangadex.org (khong can dang nhap,
// rate limit 5 request/giay). BASE_URL la trang web mangadex.org (dung lam
// link chi tiet/chuong cho app); API_URL la host API. Hai gia tri nay doc
// lap: DOMAIN trong plugin.json chi doi BASE_URL, API_URL giu nguyen.
//
// User-Agent: API MangaDex tu choi UA rong va day UA trinh duyet sang trang
// xac minh (kiem chung live 2026-11-22) nen moi request API gui UA trung
// tinh MDX_UA qua pacedFetch (file rate-limit.js). Day la truong hop site
// cu the chung minh can UA rieng (AGENTS.md muc 6 quy tac 10).
//
// File nay duoc nap boi cac script khac nen KHONG nap them file nao khac
// o day. Script nao can helper thi tu nap file lib do o dau file cua chinh
// no (config-helpers.js, fetch-helpers.js, rate-limit.js).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var BASE_URL = "https://mangadex.org";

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

var API_URL = "https://api.mangadex.org";
var COVER_URL = "https://uploads.mangadex.org/covers";
var MDX_UA = "vBook-MangaDex/1.0";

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

// MangaDex chi co mot domain chinh; mirror de trong, nguoi dung tu them
// trong cai dat neu sau nay co mirror that.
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

// --- Helper API MangaDex ---------------------------------------------------
// Goi GET toi API_URL + path, tra ve object JSON da parse hoac null.
// Di qua pacedFetch (file rate-limit.js) de co pacing + retry 429/503 +
// cooldown; header UA trung tinh bat buoc (xem ghi chu dau file).
function mdxGet(path) {
    var url = API_URL + path;
    var r = pacedFetch(url, {
        headers: { "User-Agent": MDX_UA, "Accept": "application/json" },
        referer: BASE_URL + "/"
    });
    if (!r || !r.ok || !r.res) {
        console.log("mdxGet loi " + (r ? r.error : "khong co ket qua") + ": " + url);
        return null;
    }
    var text = "";
    try {
        text = r.res.text();
    } catch (e) {
        console.log("mdxGet doc body loi: " + e);
        return null;
    }
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch (e2) {
        console.log("mdxGet JSON.parse loi: " + e2);
        return null;
    }
}

// Lay UUID tu URL trang web (mangadex.org/title/<id> hoac /chapter/<id>).
function mdxIdFromUrl(url, kind) {
    var m = String(url || "").match(new RegExp("/" + kind + "/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})"));
    return m ? m[1] : "";
}

// Tieu de uu tien: tieng Viet (title hoac altTitles) -> tieng Anh ->
// ja-ro -> bat ky ngon ngu nao con lai.
function mdxTitle(attrs) {
    var title = attrs.title || {};
    if (title.vi) return title.vi;
    var alts = attrs.altTitles || [];
    var i = 0;
    for (i = 0; i < alts.length; i++) {
        if (alts[i].vi) return alts[i].vi;
    }
    if (title.en) return title.en;
    for (i = 0; i < alts.length; i++) {
        if (alts[i].en) return alts[i].en;
    }
    if (title["ja-ro"]) return title["ja-ro"];
    for (var k in title) {
        if (title[k]) return title[k];
    }
    return "";
}

// Mo ta uu tien tieng Viet, sau do tieng Anh; cat bo link markdown don gian.
function mdxDescription(attrs) {
    var desc = attrs.description || {};
    var text = desc.vi || desc.en || "";
    if (!text) {
        for (var k in desc) {
            if (desc[k]) { text = desc[k]; break; }
        }
    }
    return String(text).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
}

// Tim relationship theo type; tra ve mang cac relationship khop.
function mdxRels(rels, type) {
    var out = [];
    var list = rels || [];
    for (var i = 0; i < list.length; i++) {
        if (list[i].type === type) out.push(list[i]);
    }
    return out;
}

// URL anh bia: COVER_URL/<mangaId>/<fileName>[.256.jpg|.512.jpg].
// size: "256" cho danh sach, "512" cho trang chi tiet, "" cho anh goc.
function mdxCover(mangaId, rels, size) {
    var covers = mdxRels(rels, "cover_art");
    if (covers.length === 0) return "";
    var file = "";
    try {
        file = covers[0].attributes.fileName || "";
    } catch (e) {
        file = "";
    }
    if (!file) return "";
    var suffix = size ? "." + size + ".jpg" : "";
    return COVER_URL + "/" + mangaId + "/" + file + suffix;
}

// Ten tac gia + hoa si (bo trung), noi bang ", ".
function mdxAuthors(rels) {
    var names = [];
    var seen = {};
    var types = ["author", "artist"];
    for (var t = 0; t < types.length; t++) {
        var list = mdxRels(rels, types[t]);
        for (var i = 0; i < list.length; i++) {
            var name = "";
            try {
                name = list[i].attributes.name || "";
            } catch (e) {
                name = "";
            }
            if (name && !seen[name]) {
                seen[name] = true;
                names.push(name);
            }
        }
    }
    return names.join(", ");
}

// Trang thai phat hanh dang tieng Viet.
function mdxStatusText(status) {
    if (status === "ongoing") return "Đang phát hành";
    if (status === "completed") return "Hoàn thành";
    if (status === "hiatus") return "Tạm ngưng";
    if (status === "cancelled") return "Đã hủy";
    return "";
}

// Mot manga (phan tu data cua /manga) -> item danh sach cua vBook.
function mdxItem(manga) {
    var attrs = manga.attributes || {};
    var rels = manga.relationships || [];
    var author = mdxAuthors(rels);
    var status = mdxStatusText(attrs.status);
    var desc = author;
    if (status) desc = desc ? desc + " • " + status : status;
    return {
        name: mdxTitle(attrs),
        cover: mdxCover(manga.id, rels, "256"),
        link: BASE_URL + "/title/" + manga.id,
        description: desc,
        tag: status,
        host: BASE_URL
    };
}
