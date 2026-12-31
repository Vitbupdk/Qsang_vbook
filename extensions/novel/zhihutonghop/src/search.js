load("hoamattroi.js");
load("nguyetmong.js");
load("chill.js");
load("domain.js");
load("tc_config.js");
load("sources.js");
function execute(key, page) {
    if (page && page !== "1") return Response.success([], "");
    var source = selectedSource();
    var handlers = { nguyetmong: searchNguyetMong, toctruyen: searchTocTruyen, yeutruyen: searchYeuTruyen, nguyetlau: searchNguyetLau, daotruyen: searchDaoTruyen };
    var items = handlers[source.id] ? handlers[source.id](key) : searchAdditional(source.id, key);
    return Response.success(items || [], "");
}

function searchAdditional(id, key) {
    if (id === "ocuadua") return searchOCuaDua(key);
    if (id === "doctruyenchill") { var chillRes = fetch(CHILL_BASE + "/?s=" + encodeURIComponent(key)); return chillRes.ok ? chillItems(chillRes.html()) : []; }
    var hosts = {
        hoamattroi: "https://hoamattroi.site",
        doctruyenchillnet: "https://www.doctruyenchill.net", metruyenhd: "https://metruyenhd.net",
        bachngoclau: "https://bachngoclau.com", comong: "https://comong.site", comonginfo: "https://comong.info",
        doctruyenchill: "https://doctruyenchill.com", laophatgia: "https://laophatgia2.fit", metruyen: "https://metruyen.fit",
        monkeyd: "https://www.monkeydd.com", mottruyen: "https://mottruyen.top", nangtho: "https://nangtho.site",
        saytruyen: "https://saytruyen.vn", tanmong: "https://yeungontinh.site",
        tiemchungot: TC_BASE_URL, tieuhoadan: "https://tieuhoadan.com", truyendexuat: "https://truyendexuat.com",
        truyentv: "https://truyentv.site", vanmonglau: "https://vanmonglau.com", vivutruyen: "https://vivutruyen.net"
    };
    var host = hosts[id];
    var encoded = encodeURIComponent(key);
    var url = host + "/tim-kiem?key_word=" + encoded + "&page=1";
    if (id === "bachngoclau" || id === "tieuhoadan") url = host + "/?s=" + encoded + "&page=1";
    if (id === "comonginfo") url = host + "/?s=" + encoded + "&paged=1";
    if (id === "metruyenhd") url = host + "/?post_type=truyen&s=" + encoded;
    if (id === "hoamattroi") url = host + "/?s=" + encoded;
    if (id === "vivutruyen") url = host + "/?s=" + encoded;
    if (id === "laophatgia" || id === "metruyen") url = host + "/?s=" + encoded + "&post_type=wp-manga";
    if (id === "monkeyd") url = host + "/tim-kiem?search=" + encoded + "&page=1";
    if (id === "mottruyen") url = host + "/tim-kiem?keyword=" + encoded;
    if (id === "tiemchungot") url = host + "/kham-pha?q=" + encoded;
    if (id === "truyendexuat") url = host + "/search/" + encoded + "/";
    if (id === "vanmonglau") url = host + "/search.php?q=" + encoded + "&page=1";
    var response = id === "hoamattroi" || id === "metruyenhd" || id === "doctruyenchillnet" ? fetch(url) : fetch(url, { headers: { "referer": host + "/", "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) return [];
    if (id === "hoamattroi") return hoaMatTroiItems(response.html());
    return id === "tiemchungot" ? tcParseBookGrid(response.html()) : parseAdditionalSearch(response.html(), host);
}

function parseAdditionalSearch(doc, host) {
    var data = [];
    var seen = {};
    var items = doc.select(".mtr-card, .story-item-list, .stories-list .story, .story-item-no-image, .page-item-detail, .product-grid .card, .search-result-item, article.post, .post-item, .category-grid-card-wrap, a.category-grid-card, a.story-card, .book-item, .story-item, .list-truyen-item-wrap, a[itemtype='https://schema.org/Book']");
    for (var i = 0; i < items.size(); i++) {
        var item = items.get(i);
        var linkEl = item.select("a.uk-position-cover");
        if (!linkEl.size()) linkEl = item.select("h3 a, h6 a, a.story-name, a.d-inline-block, a.plain");
        if (!linkEl.size()) linkEl = item.select("a[href*='/truyen/'], a[href*='/manga/'], a[href$='.html'], a[href*='manga_id=']");
        linkEl = linkEl.size() ? linkEl.first() : item;
        var link = linkEl.attr("href") || "";
        if (!link || /\/chuong[-/]|\/chapter[-/]|\/doc-truyen\//i.test(link)) continue;
        if (link.indexOf("http") !== 0) link = host + (link.charAt(0) === "/" ? link : "/" + link);
        if (host.indexOf("metruyenhd.net") >= 0 && link.indexOf("/truyen/") < 0) continue;
        if (seen[link]) continue;
        var image = item.select("img").first();
        var title = item.select("h3, h6, p[itemprop=name], .story-title").first();
        var name = (title ? title.text().trim() : "") || (linkEl.attr("aria-label") || linkEl.text()).trim() || (image ? image.attr("alt") || "" : "");
        if (host.indexOf("vivutruyen.net") >= 0 && image) name = image.attr("alt") || name;
        if (!name) continue;
        var cover = image ? image.attr("data-src") || image.attr("data-original") || image.attr("src") || "" : "";
        if (cover && cover.indexOf("http") !== 0) cover = host + (cover.charAt(0) === "/" ? cover : "/" + cover);
        seen[link] = true;
        data.push({ name: name.replace(/\s+/g, " ").trim(), link: link, cover: cover, host: host });
    }
    return data;
}

function searchOCuaDua(key) {
    var response = fetch("https://doctruyen-be-ojbd.onrender.com/api/story?search=" + encodeURIComponent(key) + "&page=1&limit=20", { headers: { "accept": "application/json" } });
    if (!response.ok) return [];
    var items = response.json().data || [];
    var data = [];
    for (var i = 0; i < items.length; i++) data.push({ name: items[i].title || "", link: "https://ocuadua.com/story/" + (items[i].slug || items[i]._id), cover: items[i].coverImage || "", host: "https://ocuadua.com" });
    return data;
}

function searchNguyetMong(key) {
    var response = fetch("https://nguyetmongthu.com/tim-kiem?q=" + encodeURIComponent(key));
    if (!response.ok) return [];
    return nguyetMongItems(response.json().novels || []);
}

function searchTocTruyen(key) {
    var response = fetch("https://toctruyen.net/content/navSearch?kw=" + encodeURIComponent(key), { headers: { "x-requested-with": "XMLHttpRequest", "referer": "https://toctruyen.net/tim-kiem" } });
    if (!response.ok) return [];
    var items = response.json().items || [];
    var data = [];
    for (var i = 0; i < items.length; i++) {
        var html = items[i];
        var href = html.match(/href="([^"]+)"/);
        var name = html.match(/<div class="mb-1">([\s\S]*?)<\/div>/);
        if (!href || !name) continue;
        var link = href[1];
        if (link.indexOf("http") !== 0) link = "https://toctruyen.net" + link;
        var image = html.match(/data-original="([^"]+)"/);
        var cover = image ? image[1] : "";
        if (cover && cover.indexOf("http") !== 0) cover = "https://toctruyen.net" + cover;
        data.push({ name: name[1].replace(/<[^>]+>/g, "").trim(), link: link, cover: cover, host: "https://toctruyen.net" });
    }
    return data;
}

function searchYeuTruyen(key) {
    var response = fetch("https://yeutruyen.me/?s=" + encodeURIComponent(key), { headers: { "referer": "https://yeutruyen.me/" } });
    if (!response.ok) return [];
    var data = [];
    var items = response.html().select(".page-content article.post");
    for (var i = 0; i < items.size(); i++) {
        var item = items.get(i);
        var image = item.select("img.slider-image");
        var link = item.select("a.uk-position-cover").attr("href") || "";
        if (link) data.push({ name: (image.attr("alt") || "").trim(), link: link, cover: image.attr("data-src") || image.attr("src") || "", description: item.select(".chap-title").text().trim(), host: "https://yeutruyen.me" });
    }
    return data;
}

function searchNguyetLau(key) {
    var page = fetchNguyetLauSearch("/novels?search=" + encodeURIComponent(key));
    if (!page || !page.props || !page.props.novels) return [];
    var items = page.props.novels.data || [];
    var data = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i] && items[i].data ? items[i].data : items[i];
        if (!item) continue;
        var cover = item.cover_image || "";
        if (cover && cover.indexOf("http") !== 0) cover = "https://nguyetlau.top/storage/" + cover.replace(/^\//, "");
        data.push({ name: item.title || "", link: "https://nguyetlau.top/novels/" + item.slug, cover: cover, host: "https://nguyetlau.top" });
    }
    return data;
}

function fetchNguyetLauSearch(path) {
    var response = fetch("https://nguyetlau.top" + path, { headers: { "Accept": "text/html", "User-Agent": "Mozilla/5.0" } });
    if (!response.ok) return null;
    var raw = response.html().select("div#app").attr("data-page");
    if (!raw) return null;
    raw = String(raw).replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    try { return JSON.parse(raw); } catch (error) { return null; }
}

function searchDaoTruyen(key) {
    var host = "https://daotruyen.me";
    var response = fetch(host + "/api/public/search?value=" + encodeURIComponent(key) + "&pageNo=0&pageSize=18", { headers: { "accept": "application/json, text/plain, */*", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/119.0.0.0", "referer": host + "/", "origin": host } });
    if (!response.ok) return [];
    var items = response.json().stories || [];
    var data = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var cover = item.image || "";
        if (cover && cover.indexOf("http") !== 0) cover = host + cover;
        data.push({ name: item.name, link: host + "/api/public/v2/" + item.url, cover: cover, host: host });
    }
    return data;
}
