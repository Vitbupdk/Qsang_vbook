// toc.js - tach muc luc chuong tu ban HTML (hoac TXT du phong) cua Project Gutenberg.
load('config.js');
load('rate-limit.js');
load('helper.js');

function loadBookSource(id) {
    var base = stripSlash(BASE_URL);
    var htmlUrls = [
        base + "/ebooks/" + id + ".html.images",
        base + "/cache/epub/" + id + "/pg" + id + "-images.html",
        base + "/ebooks/" + id + ".html.noimages"
    ];
    for (var i = 0; i < htmlUrls.length; i++) {
        var r = fetchPaced(htmlUrls[i], false);
        if (r.rateLimited) return { ok: false, error: r.error };
        if (r.ok) return { ok: true, kind: "html", url: htmlUrls[i], doc: r.doc };
    }
    var txtUrl = base + "/ebooks/" + id + ".txt.utf-8";
    var rt = fetchPaced(txtUrl, true);
    if (rt.rateLimited) return { ok: false, error: rt.error };
    if (rt.ok) return { ok: true, kind: "txt", url: txtUrl, text: rt.text };
    return { ok: false, error: "Sách #" + id + " chưa có bản đọc trực tuyến (HTML/TXT) trên Project Gutenberg" };
}

function execute(url) {
    var id = extractBookId(normalizeUrl(url));
    if (!id) return Response.error("URL sách Project Gutenberg không hợp lệ: " + url);

    var src = loadBookSource(id);
    if (!src.ok) return Response.error(src.error);

    var chapters = [];
    if (src.kind === "html") {
        var parsed = extractHtmlChapters(src.doc);
        for (var i = 0; i < parsed.items.length; i++) {
            chapters.push({
                name: parsed.items[i].name,
                url: src.url + "#pg=" + parsed.mode + ":" + i,
                description: "",
                lock: false,
                pay: false
            });
        }
    } else {
        var parts = extractTxtChapters(src.text);
        for (var j = 0; j < parts.length; j++) {
            chapters.push({
                name: parts[j].name,
                url: src.url + "#pg=txt:" + j,
                description: "",
                lock: false,
                pay: false
            });
        }
    }

    if (chapters.length === 0) {
        return Response.error("Không đọc được mục lục của sách #" + id);
    }
    return Response.success(chapters);
}
