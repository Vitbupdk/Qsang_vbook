// search.js - duyet danh sach (home/genre) va tim kiem tu khoa cho Gimy.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function parseHtmlCards(html) {
    var items = [];
    var seen = {};
    var doc = safeParseHtml(html);
    if (doc) {
        eachEl(safeSelect(doc, "a[href]"), function (el) {
            var href = elAttr(el, "href");
            var hash = extractPlayHash(href);
            if (!hash || seen[hash]) return;
            var imgs = safeSelect(el, "img");
            var img = imgs && typeof imgs.first === "function" ? imgs.first() : null;
            var cover = img ? (elAttr(img, "data-original") || elAttr(img, "data-src") || elAttr(img, "src")) : "";
            var name = cleanText(elAttr(el, "title") || (img ? elAttr(img, "alt") : "") || elText(el));
            if (!name || name.length > 120) return;
            seen[hash] = true;
            items.push({
                name: name,
                cover: absUrl(cover),
                referrerpolicy: "no-referrer",
                link: absUrl("/play/" + hash),
                description: "",
                tag: "",
                host: BASE_URL
            });
        });
    }
    return items;
}

function mapSuggestList(json) {
    var items = [];
    if (!json || !json.list || !json.list.length) return items;
    var seen = {};
    var i = 0;
    for (i = 0; i < json.list.length; i++) {
        var it = json.list[i];
        if (!it) continue;
        var rel = it.detail_link ? String(it.detail_link) : (it.id ? ("/index.php/vod/player/id/" + it.id + "/sid/1/nid/1.html") : "");
        if (!rel) continue;
        var link = absUrl(rel);
        if (seen[link]) continue;
        seen[link] = true;
        items.push({
            name: cleanText(it.name || it.vod_name || it.id || ""),
            cover: absUrl(it.pic || it.vod_pic || ""),
            referrerpolicy: "no-referrer",
            link: link,
            description: it.en ? String(it.en) : "",
            tag: "",
            host: BASE_URL
        });
    }
    return items;
}

function execute(query, page) {
    query = String(query === undefined || query === null ? "" : query).trim();
    var p = parseInt(page, 10);
    if (isNaN(p) || p < 1) p = 1;

    if (query.indexOf("/") === 0 || query.indexOf("http://") === 0 || query.indexOf("https://") === 0) {
        var tm = query.match(/\/(?:type|genre)\/(\d+)\.html/i);
        if (tm) query = "/index.php/ajax/data?mid=1&tid=" + tm[1];
        if (query.indexOf("/ajax/data") !== -1) {
            var r = fetchJson(setPageParam(query, p));
            if (!r.ok) return Response.error(r.error);
            var mapped = mapAjaxList(r.data);
            return Response.success(mapped.items, mapped.next);
        }
        var rh = fetchWithMirrors(setPageParam(query, p), { accept: "text/html" });
        if (!rh.ok) return Response.error(rh.error);
        return Response.success(parseHtmlCards(rh.text), "");
    }

    if (!query) return Response.error("Vui lòng nhập từ khóa tìm kiếm.");
    var enc = encodeURIComponent(query);

    var r1 = fetchJson("/index.php/ajax/data?mid=1&wd=" + enc + "&page=" + p);
    if (r1.ok && r1.data) {
        var m1 = mapAjaxList(r1.data);
        return Response.success(m1.items, m1.next);
    }
    if (r1.blocked || r1.rateLimited) return Response.error(r1.error);

    var sp = p > 1 ? ("/search/" + enc + "----------" + p + "---.html") : ("/search/" + enc + "-------------.html");
    var r2 = fetchWithMirrors(sp, { accept: "text/html" });
    if (r2.ok && r2.text.indexOf("nf-page") === -1) {
        var items2 = parseHtmlCards(r2.text);
        var next2 = (items2.length >= 10 && r2.text.indexOf("----------" + (p + 1) + "---.html") !== -1) ? String(p + 1) : "";
        return Response.success(items2, next2);
    }
    if (r2.blocked || r2.rateLimited) return Response.error(r2.error);

    if (p === 1) {
        var r3 = fetchJson("/index.php/ajax/suggest?mid=1&wd=" + enc);
        if (r3.ok && r3.data) return Response.success(mapSuggestList(r3.data), "");
    }

    return Response.error(r1.error || r2.error || "Không tìm kiếm được trên Gimy.");
}
