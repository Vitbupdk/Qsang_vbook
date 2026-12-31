load("domain.js");
load("sources.js");
load("nguyetmong.js");
function execute() {
    var source = selectedSource();
    var result = [];
    if (source.id === "nguyetmong") collectNguyetMongGenres(result);
    else if (source.id === "daotruyen") collectDaoTruyenGenres(result);
    else if (source.id === "nguyetlau") collectNguyetLauGenres(result);
    else if (source.id === "ocuadua") collectOCuaDuaGenres(result);
    else collectSourceGenres(source, result);
    return Response.success(result);
}

function collectSourceGenres(source, result) {
    var path = source.id === "mottruyen" ? "/the-loai/tat-ca" : "/";
    var response = fetch(source.host + path);
    if (!response.ok) return;
    var selector = 'a[href*="/the-loai/"], a[href*="/manga-genre/"], a[href*="/category/"], a[href*="/tag/"]';
    if (source.id === "toctruyen") selector = 'a[href*="tim-kiem.html?genre"], a[href*="/he-liet/"]';
    if (source.id === "yeutruyen" || source.id === "vivutruyen") selector = 'li.cat-item a.menu-item';
    if (source.id === "vanmonglau") selector = 'a[href*="danh-sach-truyen/index.php?name="]';
    var seen = {};
    function append(doc) {
        doc.select(selector).forEach(function(item) {
            var href = item.attr("href");
            var label = item.select("[itemprop=name]");
            var title = (label.size() ? label.text() : item.text()).replace(/\s+/g, " ").trim().replace(/\s*\(\d+\)$/, "");
            if (!title || !href || /^(?:javascript:|#)/i.test(href) || /\/the-loai\/tat-ca(?:[?#]|$)/.test(href)) return;
            if (/^(?:Xem (?:thêm|tất cả)|Truyện Full|Truyện mới cập nhật)$/i.test(title)) return;
            var entry = sourceEntry(source, title, href);
            if (seen[entry.input]) return;
            seen[entry.input] = true;
            if (href.indexOf("/he-liet/") >= 0) entry.title = "Hệ liệt: " + title.replace(/^Hệ liệt\s*:?\s*/i, "");
            result.push(entry);
        });
    }
    append(response.html());
    if (source.id === "metruyen") {
        var collection = fetch(source.host + "/tong-hop-cac-series-cuc-hot/");
        if (collection.ok) collection.html().select('.entry-content .image-container a[href*="/tu-khoa/"]').forEach(function(item) {
            var href = item.attr("href");
            var entry = sourceEntry(source, "", href);
            if (seen[entry.input]) return;
            seen[entry.input] = true;
            var seriesPage = fetch(href);
            if (!seriesPage.ok) return;
            var title = seriesPage.html().select("h1.item-title").text().trim();
            if (!title) return;
            entry.title = "Hệ liệt: " + title;
            result.push(entry);
        });
    }
    if (source.id === "toctruyen") {
        var next = source.host + "/danh-sach-he-liet";
        var visited = {};
        while (next && !visited[next]) {
            visited[next] = true;
            var series = fetch(next);
            if (!series.ok) break;
            var doc = series.html();
            append(doc);
            var current = parseInt((next.match(/[?&]page=(\d+)/) || ["", "1"])[1], 10);
            var href = doc.select('a[href="/danh-sach-he-liet?page=' + (current + 1) + '"]').attr("href");
            next = href ? source.host + href : "";
        }
    }
}

function collectNguyetMongGenres(result) {
    var response = fetch("https://nguyetmongthu.com/the-loai");
    if (!response.ok) return;
    var props = nguyetMongProps(response.html());
    var genres = props && props.genres ? props.genres : [];
    for (var i = 0; i < genres.length; i++) {
        result.push({ title: genres[i].name, input: "/the-loai/" + genres[i].slug, script: "gen_nguyetmongthu.js" });
    }
}

function collectDaoTruyenGenres(result) {
    var response = fetch("https://daotruyen.me/api/public/categories", { headers: { "accept": "application/json, text/plain, */*", "user-agent": "Mozilla/5.0 Chrome/119.0.0.0", "referer": "https://daotruyen.me/", "origin": "https://daotruyen.me" } });
    if (!response.ok) return;
    var items = response.json() || [];
    for (var i = 0; i < items.length; i++) {
        if (items[i].id && items[i].categoryName && !/^[\s.]+$/.test(items[i].categoryName)) result.push({ title: items[i].categoryName, input: "/api/public/v2/stories-by-category/" + items[i].id + "?pageNo=0&pageSize=20", script: "gen_daotruyen.js" });
    }
}

function collectNguyetLauGenres(result) {
    var response = fetch("https://nguyetlau.top/novels", { headers: { "Accept": "text/html", "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) return;
    var raw = response.html().select("div#app").attr("data-page");
    if (!raw) return;
    raw = String(raw).replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    try {
        var page = JSON.parse(raw);
        var items = page.props && page.props.categories && page.props.categories.data ? page.props.categories.data : [];
        for (var i = 0; i < items.length; i++) result.push({ title: items[i].name, input: "/novels?category=" + items[i].slug, script: "gen_nguyetlau.js" });
    } catch (error) {}
}


function collectOCuaDuaGenres(result) {
    // Labels used by the source navigation; the public API accepts genre names.
    var names = ["Ngôn Tình", "Tiên Hiệp", "Xuyên Không", "Hài Hước", "Đô Thị", "Đoản Văn", "Lịch Sử", "Trọng Sinh", "Linh Dị", "Mạt Thế", "Ngọt", "HE", "Cổ Đại", "Gia Đình", "Tổng Tài", "Thanh Xuân", "Nữ phụ", "Nam phụ lên ngôi", "Nữ chính mạnh mẽ", "Phục Thù", "hôn nhân", "Dị Giới", "Đam Mỹ", "Ngược", "Khác", "Sủng", "Huyền Huyễn", "Phương Tây", "Dị Năng", "Trả Thù", "Hiện Đại", "Hệ Thống", "Vả Mặt", "Chữa Lành", "Nữ Cường", "Gia Đấu", "Sảng văn", "Cung đấu", "Plot twist", "Ngoại tình", "Tra nam"];
    for (var i = 0; i < names.length; i++) result.push({ title: names[i], input: "https://doctruyen-be-ojbd.onrender.com/api/story?genre=" + encodeURIComponent(names[i]) + "&page=1&limit=20", script: "gen_ocuadua.js" });
}
