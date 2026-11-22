// genre.js — Doc the loai live tu trang /the-loai (a[href^="/the-loai/"],
// ~121 muc, kiem chung 2026-11-22). Neu fetch that bai thi dung
// fallback cung.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

var FALLBACK_GENRES = [
    ["Ngôn Tình", "ngon-tinh"], ["Tiên Hiệp", "tien-hiep"],
    ["Đam Mỹ", "dam-my"], ["Dị Giới", "di-gioi"],
    ["Xuyên Không", "xuyen-khong"], ["Đô Thị", "do-thi"],
    ["Trọng Sinh", "trong-sinh"], ["Huyền Huyễn", "huyen-huyen"],
    ["Cổ Đại", "co-dai"], ["Hiện Đại", "hien-dai"],
    ["Cung Đấu", "cung-dau"], ["Hệ Thống", "he-thong"]
];

function execute() {
    var r = fetchUPage(BASE_URL + "/the-loai");
    if (!r.error) {
        var data = [];
        var seen = {};
        var links = r.doc.select("a[href^='/the-loai/']");
        for (var i = 0; i < links.size(); i++) {
            var a = links.get(i);
            var href = String(a.attr("href") || "").trim();
            if (!href) continue;
            var clean = href.split("?")[0].split("#")[0].replace(/\/+$/, "");
            if (clean === "/the-loai" || seen[clean]) continue;
            var title = cleanText(a.text());
            if (!title) continue;
            seen[clean] = true;
            data.push({ title: title, input: normalizeUrl(clean), script: "gen.js" });
        }
        if (data.length > 0) return Response.success(data);
    }

    var out = [];
    for (var j = 0; j < FALLBACK_GENRES.length; j++) {
        out.push({
            title: FALLBACK_GENRES[j][0],
            input: BASE_URL + "/the-loai/" + FALLBACK_GENRES[j][1],
            script: "gen.js"
        });
    }
    return Response.success(out);
}
