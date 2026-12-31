load("config.js");

function execute(url) {
    url = normalizeUrl(url);
    if (!url) return Response.error("Liên kết mục từ Baidu Baike không hợp lệ.");
    var doc = bkDocument(url);
    if (!doc) return Response.error(BAIKE_ERROR);
    if (url.indexOf("/tashuo/") > 0) return bkTashuo(doc, url);
    if (url.indexOf("/vbaike/") > 0) return bkGraphic(doc, url);
    var metadata = {};
    var state = doc.select("script#__NEXT_DATA__");
    if (state.size()) {
        try {
            metadata = JSON.parse(String(state.first().html())).props.pageProps.pageData || {};
        } catch (stateError) {}
    }
    var name = bkText(metadata.lemmaTitle) || bkText(doc.select("#J-lemma-title").text());
    var cover = metadata.abstractAlbum && metadata.abstractAlbum.coverPic ? bkText(metadata.abstractAlbum.coverPic.url) : "";
    var tags = [];
    var classes = metadata.extData && metadata.extData.kpdClassify;
    if (Array.isArray(classes)) {
        for (var i = 0; i < classes.length; i++) {
            if (classes[i].name) tags.push(String(classes[i].name));
        }
    }
    var content = "";
    var parts = doc.select("[data-region=summary] > [data-tag], [data-region=lemmaCard] [class*=index_cardItem__], div[class*=index_contentBlock__] > [data-tag]");
    if (!name || !parts.size()) return Response.error("Không tìm thấy thân bài mục từ Baidu Baike.");
    var media = { url: url, seen: {} };
    parts.forEach(function (part) { content += bkBlock(part, media); });
    content = content.replace(/\sstyle="[^"]*"/g, "").replace(/<p>\s*<\/p>/g, "");
    if (!content.trim()) return Response.error("Không tìm thấy thân bài mục từ Baidu Baike.");
    return Response.success({
        name: name,
        author: "",
        cover: cover,
        time: bkText(metadata.createTime),
        edited_time: bkText(metadata.updateTime),
        source_name: "百度百科",
        tags: tags,
        content: content,
        content_format: "html",
        headers: bkHeaders(url)
    });
}

function bkMediaLink(element, media) {
    if (!media || !media.url) return "";
    var links = [], src = bkText(element.attr("src") || element.attr("data-src"));
    if (src) links.push(src);
    element.select("video[src], source[src], iframe[src], iframe[data-src], a[href]").forEach(function (node) {
        var link = bkText(node.attr("src") || node.attr("data-src") || node.attr("href"));
        if (link) links.push(link);
    });
    if (!links.length) links.push(media.url);
    var html = "";
    for (var i = 0; i < links.length; i++) {
        var link = links[i];
        if (link.indexOf("//") === 0) link = "https:" + link;
        if (link.charAt(0) === "/") link = BASE_URL + link;
        if (!/^https?:\/\//i.test(link) || media.seen[link]) continue;
        media.seen[link] = true;
        html += '<p><a href="' + bkEscape(link) + '">Xem media trên trang nguồn</a></p>';
    }
    return html;
}

function bkAlbum(element) {
    var html = "";
    element.select("[data-src], [id^=image-table-]").forEach(function (item) {
        var src = bkText(item.select("img[src]").attr("src"));
        if (!src) {
            var background = bkText(item.select("[style*=background-image]").attr("style"));
            var match = background.match(/url\(["']?(https?:\/\/[^\s"')]+)["']?\)/);
            if (match) src = match[1];
        }
        if (!/^https?:\/\//i.test(src)) return;
        html += '<p><img src="' + bkEscape(src) + '"></p>';
        var caption = bkEscape(item.select("[class*=index_itemDesc__], [class*=index_imageTitle__]").text());
        if (caption) html += "<p>" + caption + "</p>";
    });
    return html;
}

function bkBlock(element, media) {
    var tag = bkText(element.attr("data-tag"));
    var type = bkText(element.attr("data-module-type"));
    if (tag === "header") {
        var level = Math.min(6, Math.max(2, (parseInt(element.attr("data-level"), 10) || 1) + 1));
        return "<h" + level + ">" + bkEscape(element.attr("data-title") || element.text()) + "</h" + level + ">";
    }
    if (bkText(element.attr("class")).indexOf("index_cardItem__") >= 0) {
        return "<p><b>" + bkEscape(element.select("[class*=index_cardName__]").text()) + "：</b>" + bkEscape(element.select("[class*=index_cardValue__]").text()) + "</p>";
    }
    if (type === "album") return bkAlbum(element);
    if (type === "video") return bkMediaLink(element, media);
    var body = Html.parse(String(element.html()));
    var mediaLinks = "";
    body.select("iframe, [data-module-type=video]").forEach(function (embed) { mediaLinks += bkMediaLink(embed, media); });
    body.select("script, style, svg, button, iframe, [data-no-select], [data-module-type=video]").remove();
    var albums = "";
    body.select("[data-module-type=album]").forEach(function (album) { albums += bkAlbum(album); });
    body.select("[data-module-type=album]").remove();
    if (type === "table") {
        var title = bkEscape(body.select("[class*=index_moduleTable__title__]").text());
        var table = body.select("table");
        // Baike also marks image galleries without a table element as tables.
        var data = table.size() ? "<table>" + table.html() + "</table>" : bkAlbum(body);
        return (title ? "<p><b>" + title + "</b></p>" : "") + data + albums + mediaLinks;
    }
    if (tag === "paragraph") return "<p>" + body.select("body").html() + "</p>" + albums + mediaLinks;
    if (tag === "list") return "<ul>" + body.select("body").html() + "</ul>" + albums + mediaLinks;
    return "";
}

function bkTashuo(doc, url) {
    var name = bkText(doc.select("#article .caption, #article_main .caption").text());
    var bodies = doc.select(".main-text");
    if (!name || !bodies.size()) return Response.error("Không tìm thấy nội dung bài TA说.");
    var body = bodies.first();
    var media = { url: url, seen: {} }, mediaLinks = "";
    body.select("iframe, [data-module-type=video]").forEach(function (embed) { mediaLinks += bkMediaLink(embed, media); });
    body.select("script, style, iframe, button, [data-module-type=video]").remove();
    if (!bkText(body.text()) && !body.select("img[src], video[src], audio[src], table").size() && !mediaLinks) {
        return Response.error("Nội dung bài TA说 đang trống.");
    }
    var statement = bkText(doc.select("#article .article-statement, .publish-time").text());
    var published = statement.match(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
    var updated = statement.match(/更新：\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
    return Response.success({
        name: name,
        author: bkText(doc.select(".top-author-info-wrapper .author-name").text()) || bkText(doc.select("#article .caption-info").text()).replace(/^作者\s*/, ""),
        cover: bkText(body.select("img").attr("src")),
        time: published ? published[1] : "",
        edited_time: updated ? updated[1] : "",
        source_name: "百科TA说",
        content: String(body.html()).replace(/\sstyle="[^"]*"/g, "") + mediaLinks,
        content_format: "html",
        headers: bkHeaders(url)
    });
}

function bkGraphic(doc, url) {
    var metadata = {};
    var state = doc.select("script[type=application/ld+json]");
    if (state.size()) {
        try { metadata = JSON.parse(String(state.first().html())); } catch (stateError) {}
    }
    var name = bkText(metadata.title) || bkText(doc.select(".lsider .content h1").text());
    var content = "<p>" + bkEscape(metadata.description || doc.select(".lsider .content > p").text()) + "</p>";
    var count = 0;
    var cover = "";
    doc.select(".lsider .content .gallary img, .image-content-el .lazy-img[data-url]").forEach(function (image) {
        var src = bkText(image.attr("data-url") || image.attr("data-src") || image.attr("src"));
        if (!/^https?:\/\//.test(src)) return;
        if (!cover) cover = src;
        content += '<p><img src="' + bkEscape(src) + '"></p>';
        count++;
    });
    if (!name || !count) return Response.error("Không tìm thấy nội dung bài 图解百科.");
    return Response.success({
        name: name,
        author: bkText(doc.select(".person-info h2").text()),
        cover: metadata.images && metadata.images.length ? bkText(metadata.images[0]) : cover,
        time: bkText(metadata.pubDate),
        edited_time: bkText(metadata.upDate),
        source_name: "V百科 · 图解百科",
        content: content,
        content_format: "html",
        headers: bkHeaders(url)
    });
}
