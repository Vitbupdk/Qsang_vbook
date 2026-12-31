load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    var host = sourceHost(url);
    var isFive = /quanben5\.com/.test(host);
    url = url.replace(/\/?$/, "/") + (isFive ? "xiaoshuo.html" : "list.html");
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var loaded = isFive ? { doc: response.html() } : expandedList(String(response.text()), url);
    if (loaded.error) return Response.error(loaded.error);
    var chapters = [], seen = {};
    function add(links) {
        links.forEach(function (e) {
            var href = e.attr("href").replace(/^\/amp\/n\//, "/n/");
            var link = /^https?:\/\//.test(href) ? href : host + href;
            if (!e.text() || seen[link]) return;
            seen[link] = true;
            chapters.push({ name: e.text(), url: link, host: host });
        });
    }
    if (isFive) add(loaded.doc.select("ul.list li a[href]"));
    else if (!loaded.middle) add(loaded.doc.select("ul.list3 li a[href]"));
    else {
        var lists = loaded.doc.select("ul.list3");
        var head = lists.first().select("li a[href]");
        var middle = loaded.middle.select("li a[href]");
        var amp = loaded.doc.select("link[rel=amphtml]").attr("href");
        if (!head.size() || !middle.size() || !amp) return Response.error("Mục lục chưa đầy đủ.");
        add(head);
        // Only fill the gap at the join. Elsewhere the AMP list can include deleted chapters.
        var full = fetch(amp);
        if (!full.ok) return Response.error("HTTP " + full.status);
        var start = head.last().attr("href"), end = middle.first().attr("href");
        var gap = [], inside = false, found = false;
        full.html().select("ul.list3 li a[href]").forEach(function (e) {
            var href = e.attr("href").replace(/^\/amp\/n\//, "/n/");
            if (href === start) inside = true;
            else if (inside && href === end) { inside = false; found = true; }
            else if (inside) gap.push(e);
        });
        if (!found) return Response.error("Không khớp được hai phần mục lục.");
        add(gap);
        add(middle);
        add(lists.last().select("li a[href]"));
    }
    if (!chapters.length) return Response.error("Không tìm thấy mục lục.");
    return Response.success(chapters);
}
