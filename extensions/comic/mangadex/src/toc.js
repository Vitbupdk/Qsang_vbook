// toc.js — muc luc chuong cua mot truyen MangaDex qua API JSON.
// API: GET /manga/<id>/feed?translatedLanguage[]=<lang>&order[volume]=asc
//      &order[chapter]=asc&limit=500&offset=<n>&includes[]=scanlation_group
// Uu tien ban dich tieng Viet; truyen chua co ban Viet thi dung ban Anh.
// Bo qua chuong externalUrl (vd MangaPlus) va chuong pages=0 vi khong doc
// truc tiep duoc trong app. Nhieu nhom dich cung mot so chuong thi giu ban
// nhieu trang nhat. Tuong thich Rhino ES6: var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');

// Tai toan bo feed mot ngon ngu (phan trang offset toi khi het total).
// Tra ve mang chuong tho, hoac null neu loi mang/API.
function fetchFeed(mangaId, lang) {
    var all = [];
    var offset = 0;
    var limit = 500;
    while (true) {
        var path = "/manga/" + mangaId + "/feed?translatedLanguage[]=" + lang +
            "&order[volume]=asc&order[chapter]=asc&limit=" + limit + "&offset=" + offset +
            "&includes[]=scanlation_group";
        var data = mdxGet(path);
        if (!data || !data.data) return null;
        for (var i = 0; i < data.data.length; i++) all.push(data.data[i]);
        offset += data.data.length;
        var total = typeof data.total === "number" ? data.total : all.length;
        if (data.data.length === 0 || offset >= total) break;
    }
    return all;
}

// Ten nhom dich cua mot chuong (relationship scanlation_group).
function groupName(chap) {
    var groups = mdxRels(chap.relationships, "scanlation_group");
    if (groups.length === 0) return "";
    try {
        return groups[0].attributes.name || "";
    } catch (e) {
        return "";
    }
}

// Khoa so chuong de sap xep: chuong null (oneshot) -> 0.
function chapterNumber(attrs) {
    var n = parseFloat(attrs.chapter);
    return isNaN(n) ? 0 : n;
}

// Loc chuong doc duoc + bo trung theo (volume, chapter), giu ban nhieu
// trang nhat khi nhieu nhom dich cung dich mot chuong. Tra ve mang chuong
// dang vBook (chua sap xep).
function readableChapters(feed) {
    var byKey = {};
    var keys = [];
    for (var i = 0; i < feed.length; i++) {
        var chap = feed[i];
        var attrs = chap.attributes || {};
        if (attrs.externalUrl) continue;
        if (!attrs.pages || attrs.pages <= 0) continue;
        var key = String(attrs.volume || "") + "_" + String(attrs.chapter || "");
        if (!byKey[key]) {
            byKey[key] = chap;
            keys.push(key);
        } else if ((attrs.pages || 0) > (byKey[key].attributes.pages || 0)) {
            byKey[key] = chap;
        }
    }

    var chapters = [];
    for (var k = 0; k < keys.length; k++) {
        var c = byKey[keys[k]];
        var a = c.attributes || {};
        var name = "";
        if (a.chapter) {
            name = "Chương " + a.chapter;
            if (a.title) name += " - " + a.title;
        } else {
            name = a.title || "Oneshot";
        }
        chapters.push({
            name: name,
            url: BASE_URL + "/chapter/" + c.id,
            description: groupName(c),
            lock: false,
            pay: false,
            _num: chapterNumber(a)
        });
    }
    return chapters;
}

function execute(url) {
    url = normalizeUrl(url);
    var id = mdxIdFromUrl(url, "title");
    if (!id) return Response.error("Không đọc được mã truyện từ URL: " + url);

    var feed = fetchFeed(id, "vi");
    if (feed === null) return Response.error("Không tải được mục lục từ MangaDex: " + url);
    var chapters = readableChapters(feed);
    if (chapters.length === 0) {
        // Ban Viet khong co chuong doc truc tiep (vd toan chuong nguon
        // ngoai) -> thu ban Anh truoc khi bao loi.
        feed = fetchFeed(id, "en");
        if (feed === null) return Response.error("Không tải được mục lục từ MangaDex: " + url);
        chapters = readableChapters(feed);
    }

    chapters.sort(function (x, y) { return x._num - y._num; });
    for (var j = 0; j < chapters.length; j++) delete chapters[j]._num;

    if (chapters.length === 0) {
        return Response.error("Truyện chưa có chương tiếng Việt/Anh đọc trực tiếp được (chương có thể chỉ có ở nguồn ngoài như MangaPlus).");
    }
    return Response.success(chapters);
}
