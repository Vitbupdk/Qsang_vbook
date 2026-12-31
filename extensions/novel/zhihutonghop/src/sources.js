var ZHIHU_SOURCES = [
    {"id": "hoamattroi", "name": "Hoa Mặt Trời", "host": "https://hoamattroi.site", "script": "gen_other.js", "home": [["Mới cập nhật", "/truyen-moi-nhat/"], ["Truyện hot", "/truyen-hot/"]]},
    {"id": "toctruyen", "name": "Toctruyen", "host": "https://toctruyen.net", "script": "gen_toctruyen.js", "home": [["Danh sách truyện", "/tim-kiem.html"]]},
    {"id": "daotruyen", "name": "Đảo Truyện", "host": "https://daotruyen.me", "script": "gen_daotruyen.js", "home": [["Mới cập nhật", "/api/public/stories"]]},
    {"id": "monkeyd", "name": "MonkeyD", "host": "https://www.monkeydd.com", "script": "gen_monkeyd.js", "home": [["Truyện mới", "truyen-moi"], ["Hoàn thành", "truyen-hoan-thanh"]]},
    {"id": "mottruyen", "name": "Mọt Truyện", "host": "https://mottruyen.top", "script": "gen_other.js", "home": [["Truyện mới", "/danh-sach/truyen-moi"], ["Truyện hot", "/danh-sach/truyen-hot"], ["Hoàn thành", "/danh-sach/truyen-full"]]},
    {"id": "nguyetmong", "name": "Nguyệt Mộng Thư", "host": "https://nguyetmongthu.com", "script": "gen_nguyetmongthu.js", "home": [["Mới cập nhật", "/truyen"], ["Hoàn thành", "/truyen?status=completed"], ["Đang ra", "/truyen?status=ongoing"]]},
    {"id": "yeutruyen", "name": "Yêu Truyện", "host": "https://yeutruyen.me", "script": "gen_yeutruyen.js", "home": [["Mới cập nhật", "/moi-cap-nhat/"], ["Đề cử", "/de-cu/"]]},
    {"id": "nguyetlau", "name": "Nguyệt Lâu", "host": "https://nguyetlau.top", "script": "gen_nguyetlau.js", "home": [["Mới cập nhật", "/novels?sort=latest_chapter"]]},
    {"id": "bachngoclau", "name": "Bạch Ngọc Lâu", "host": "https://bachngoclau.com", "script": "gen_other.js", "home": [["Mới cập nhật", "/truyen/"]]},
    {"id": "comong", "name": "Cổ Mộng", "host": "https://comong.site", "script": "gen_other.js", "home": [["Mới cập nhật", "https://comong.site"]]},
    {"id": "comonginfo", "name": "Cổ Mộng Info", "host": "https://comong.info", "script": "gen_other.js", "home": [["Mới cập nhật", "https://comong.info"]]},
    {"id": "doctruyenchill", "name": "Đọc Truyện Chill", "host": "https://doctruyenchill.com", "script": "gen_other.js", "home": [["Mới cập nhật", "/truyen/"], ["Hoàn thành", "/truyen-full/"]]},
    {"id": "laophatgia", "name": "Lão Phật Gia", "host": "https://laophatgia2.fit", "script": "gen_other.js", "home": [["Mới cập nhật", "/"]]},
    {"id": "metruyen", "name": "Mê Truyện", "host": "https://metruyen.fit", "script": "gen_other.js", "home": [["Mới cập nhật", "/"]]},
    {"id": "nangtho", "name": "Nàng Thơ", "host": "https://nangtho.site", "script": "gen_other.js", "home": [["Mới cập nhật", "https://nangtho.site"]]},
    {"id": "ocuadua", "name": "Ổ Của Dưa", "host": "https://ocuadua.com", "script": "gen_ocuadua.js", "home": [["Truyện hot", "https://doctruyen-be-ojbd.onrender.com/api/story?filter=popular&page=1&limit=20"], ["Mới cập nhật", "https://doctruyen-be-ojbd.onrender.com/api/story?filter=recent&page=1&limit=20"]]},
    {"id": "saytruyen", "name": "Say Truyện", "host": "https://saytruyen.vn", "script": "gen_other.js", "home": [["Mới cập nhật", "https://saytruyen.vn"]]},
    {"id": "tanmong", "name": "Tản Mộng", "host": "https://yeungontinh.site", "script": "gen_other.js", "home": [["Mới cập nhật", "/"], ["Hoàn thành", "/truyen-full"]]},
    {"id": "tiemchungot", "name": "Tiệm Chữ Ngọt", "host": TC_BASE_URL, "script": "gen_other.js", "home": [["Khám phá", "/kham-pha"], ["Hoàn thành", "/truyen-full"]]},
    {"id": "tieuhoadan", "name": "Tiểu Hoa Đán", "host": "https://tieuhoadan.com", "script": "gen_other.js", "home": [["Mới cập nhật", "/truyen/"], ["Hoàn thành", "/truyen-full/"]]},
    {"id": "truyendexuat", "name": "Truyện Đề Xuất", "host": "https://truyendexuat.com", "script": "gen_other.js", "home": [["Mới cập nhật", "/moi-cap-nhat/"]]},
    {"id": "truyentv", "name": "Truyện TV", "host": "https://truyentv.site", "script": "gen_other.js", "home": [["Truyện mới", "/danh-sach/truyen-moi"], ["Truyện hot", "/danh-sach/truyen-hot"], ["Hoàn thành", "/danh-sach/truyen-full"]]},
    {"id": "vanmonglau", "name": "Vân Mộng Lâu", "host": "https://vanmonglau.com", "script": "gen_other.js", "home": [["Mới cập nhật", "/danh-sach-truyen/"], ["Hoàn thành", "/danh-sach-truyen/index.php?name=Truy%E1%BB%87n%20Full"]]},
    {"id": "vivutruyen", "name": "Vivu Truyện NET", "host": "https://vivutruyen.net", "script": "gen_vivutruyen_net.js", "home": [["Mới cập nhật", "/moi-cap-nhat/"], ["Đề cử", "/de-cu/"]]},
    {"id": "doctruyenchillnet", "name": "Đọc Truyện Chill NET", "host": "https://www.doctruyenchill.net", "script": "gen_other.js", "home": [["Mới cập nhật", "/"]]},
    {"id": "metruyenhd", "name": "Mê Truyện HD", "host": "https://metruyenhd.net", "script": "gen_other.js", "home": [["Truyện mới", "/tim-truyen/?sapxep=date"], ["Truyện hot", "/hot/"], ["Hoàn thành", "/tinh-trang/hoan-thanh/"], ["Đang ra", "/tinh-trang/dang-tien-hanh/"]]}
];

function selectedSource() {
    var name = typeof SOURCE === "undefined" ? "Truyện Đề Xuất" : String(SOURCE);
    for (var i = 0; i < ZHIHU_SOURCES.length; i++) {
        if (ZHIHU_SOURCES[i].name === name) return ZHIHU_SOURCES[i];
    }
    for (var j = 0; j < ZHIHU_SOURCES.length; j++) {
        if (ZHIHU_SOURCES[j].id === "truyendexuat") return ZHIHU_SOURCES[j];
    }
}

function sourceEntry(source, title, path) {
    var url = String(path);
    if (url.indexOf("http") !== 0) url = source.host + "/" + url.replace(/^(?:\.\.?\/)+/, "").replace(/^\//, "");
    var input = url;
    if (source.script === "gen_other.js") input = source.id + "|" + url;
    if (source.id === "monkeyd") input = url.replace(/^https?:\/\/[^/]+\//, "").replace(/\.html$/, "");
    return { title: title, input: input, script: source.script };
}
