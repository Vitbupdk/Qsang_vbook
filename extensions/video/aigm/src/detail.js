// detail.js - chi tiet phim tu trang /play/<hash> cua Gimy.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function extractMeta(html, attrName, attrVal) {
    var s = String(html || "");
    var a = escapeRegex(attrName);
    var v = escapeRegex(attrVal);
    var pats = [
        "<meta\\b[^>]*\\b" + a + "\\s*=\\s*[\"']" + v + "[\"'][^>]*\\bcontent\\s*=\\s*\"([^\"]*)\"",
        "<meta\\b[^>]*\\b" + a + "\\s*=\\s*[\"']" + v + "[\"'][^>]*\\bcontent\\s*=\\s*'([^']*)'",
        "<meta\\b[^>]*\\bcontent\\s*=\\s*\"([^\"]*)\"[^>]*\\b" + a + "\\s*=\\s*[\"']" + v + "[\"']"
    ];
    var i = 0;
    for (i = 0; i < pats.length; i++) {
        var m = new RegExp(pats[i], "i").exec(s);
        if (m) return cleanText(m[1]);
    }
    return "";
}

function stripTitleSuffix(t) {
    return cleanText(t)
        .replace(/\s*[-_|]\s*(免費)?線上看.*$/i, "")
        .replace(/\s*[-_|]\s*Gimy.*$/i, "")
        .trim();
}

function parseBreadcrumbs(html) {
    var out = { name: "", genres: [] };
    var seen = {};
    var re = /<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
    var m = null;
    while ((m = re.exec(String(html || ""))) !== null) {
        var parsed = null;
        try { parsed = JSON.parse(m[1].trim()); } catch (e) { parsed = null; }
        if (!parsed) continue;
        var list = (typeof parsed.length === "number") ? parsed : [parsed];
        var i = 0;
        for (i = 0; i < list.length; i++) {
            var obj = list[i];
            if (!obj || obj["@type"] !== "BreadcrumbList" || !obj.itemListElement) continue;
            var els = obj.itemListElement;
            var j = 0;
            for (j = 0; j < els.length; j++) {
                var it = els[j];
                if (!it || !it.name) continue;
                var label = cleanText(it.name);
                var itemUrl = it.item ? String(it.item) : "";
                var tm = itemUrl.match(/\/type\/(\d+)\.html/i);
                if (tm && !seen[tm[1]]) {
                    seen[tm[1]] = true;
                    out.genres.push({ title: label, input: "/index.php/ajax/data?mid=1&tid=" + tm[1], script: "search.js" });
                } else if (!itemUrl && j === els.length - 1 && label) {
                    out.name = label;
                }
            }
        }
    }
    return out;
}

function execute(url) {
    url = normalizeUrl(url);
    var r = fetchWithMirrors(url, { accept: "text/html" });
    if (!r.ok) return Response.error(r.error);
    var html = r.text;
    if (!html || html.indexOf("nf-page") !== -1) {
        return Response.error("Không tìm thấy trang phim hoặc phim đã bị gỡ.");
    }

    var crumbs = parseBreadcrumbs(html);
    var player = extractPlayerAaaa(html);
    var vod = player ? player.vod : null;
    var ogTitle = stripTitleSuffix(extractMeta(html, "property", "og:title"));
    var tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    var titleTag = tm ? stripTitleSuffix(tm[1]) : "";
    var h1Text = "";
    var doc = safeParseHtml(html);
    if (doc) {
        var h1s = safeSelect(doc, "h1");
        if (h1s && typeof h1s.first === "function") h1Text = elText(h1s.first());
    }

    var name = cleanText((vod && vod.vod_name) || crumbs.name || ogTitle || h1Text || titleTag);
    if (!name) return Response.error("Không đọc được tiêu đề phim từ trang nguồn.");

    var cover = absUrl(extractMeta(html, "property", "og:image") || (vod && vod.vod_pic) || "");
    var desc = extractMeta(html, "property", "og:description") || extractMeta(html, "name", "description");
    desc = desc.replace(/^《[^》]+》\s*(?:免費)?線上看[，,：:\s]*/, "").trim();

    var author = cleanText((vod && (vod.vod_director || vod.vod_actor)) || "");
    var remarks = cleanText((vod && vod.vod_remarks) || "");
    var info = [];
    if (vod && vod.vod_class) info.push("Thể loại: " + cleanText(vod.vod_class));
    if (vod && vod.vod_year) info.push("Năm: " + cleanText(vod.vod_year));
    if (vod && vod.vod_area) info.push("Khu vực: " + cleanText(vod.vod_area));
    if (remarks) info.push("Trạng thái: " + remarks);
    if (vod && vod.vod_director) info.push("Đạo diễn: " + cleanText(vod.vod_director));
    if (vod && vod.vod_actor) info.push("Diễn viên: " + cleanText(vod.vod_actor));
    if (info.length === 0 && crumbs.genres.length > 0) {
        var gNames = [], k = 0;
        for (k = 0; k < crumbs.genres.length; k++) gNames.push(crumbs.genres[k].title);
        info.push("Danh mục: " + gNames.join(" / "));
    }

    return Response.success({
        name: name,
        author: author,
        cover: cover,
        referrerpolicy: "no-referrer",
        description: desc,
        detail: info.join("<br>"),
        url: url,
        host: BASE_URL,
        type: "video",
        format: "video",
        ongoing: !/(完結|完结|全集|集全|HD|正片|BD)/i.test(remarks),
        genres: crumbs.genres
    });
}
