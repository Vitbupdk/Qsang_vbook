load("config.js");

function shMediaAttr(value) {
    return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function shPageVideo(doc) {
    var scripts = doc.select("script"), stream = "", height = -1;
    for (var i = 0; i < scripts.size(); i++) {
        var text = String(scripts.get(i).html());
        if (text.indexOf("videoLevel[") < 0) continue;
        // Video-page renditions are JavaScript assignments, outside the article DOM.
        var pattern = /videoLevel\[\d+\]\s*=\s*\{([^{}]*)\}/g, match;
        while ((match = pattern.exec(text))) {
            var url = /\burl\s*:\s*["'](https?:\/\/[^"']+)["']/.exec(match[1]);
            var size = /\bheight\s*:\s*["']?(\d+)/.exec(match[1]);
            var currentHeight = size ? Number(size[1]) : 0;
            if (url && currentHeight > height) {
                stream = url[1];
                height = currentHeight;
            }
        }
    }
    if (!stream) return "";
    var poster = shImageUrl(String(doc.select("#sohuplayer img").attr("src")));
    return '<video controls preload="none" src="' + shMediaAttr(stream) + '"' + (poster ? ' poster="' + shMediaAttr(poster) + '"' : '') + '></video>';
}

function shVideoHtml(id, articleUrl) {
    if (!/^\d+$/.test(id)) return "";
    try {
        var response = shFetch("https://my-pc.tv.sohu.com/play/videonew.do?vid=" + id + "&ver=1&ssl=1&referer=" + encodeURIComponent(articleUrl) + "&platform_source=pc", {timeout: 6000});
        if (!response || !response.ok) return "";
        var meta = response.json();
        var media = meta && meta.data;
        if (Number(meta.status) !== 1 || !media || !Array.isArray(media.mp4PlayUrl) || media.mp4PlayUrl.length !== 1) return "";
        response = shFetch(media.mp4PlayUrl[0], {timeout: 6000});
        if (!response || !response.ok) return "";
        var routes = response.json();
        var servers = routes && routes.servers || [];
        for (var i = 0; i < servers.length; i++) {
            var stream = String(servers[i].url || "");
            if (!/^https?:\/\//i.test(stream) || !/\.mp4(?:[?#]|$)/i.test(stream)) continue;
            var poster = shImageUrl(media.coverImg || "");
            return '<video controls preload="none" src="' + shMediaAttr(stream) + '"' + (poster ? ' poster="' + shMediaAttr(poster) + '"' : '') + '></video>';
        }
    } catch (error) {}
    return "";
}

function shSohuVideos(html, articleUrl) {
    return String(html).replace(/<div\b[^>]*\bclass="[^"]*\bplace_video\b[^"]*"[^>]*>/gi, function (tag) {
        var node = Html.parse(tag + "</div>").select(".place_video").first();
        if (String(node.attr("data-site")) !== "2") return tag;
        return tag + shVideoHtml(String(node.attr("data-bid")), articleUrl);
    });
}

function shEmbeddedHtml(html) {
    // The bridge has no replaceWith; inspect each frame with jsoup before replacing its HTML.
    return String(html).replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, function (markup) {
        var frame = Html.parse(markup).select("iframe").first();
        var src = String(frame.attr("src") || frame.attr("data-src") || frame.attr("data-s9e-mediaembed-src"));
        if (!src || /^(?:javascript|data|blob):/i.test(src)) return "";
        src = shAbs(src);
        if (!/^https?:\/\//i.test(src)) return "";
        var escaped = shMediaAttr(src);
        // The reader drops unsupported providers, so keep an accessible source link as well.
        return '<iframe src="' + escaped + '" allowfullscreen></iframe><p><a href="' + escaped + '">打开视频或嵌入内容</a></p>';
    });
}

function execute(url) {
    url = shCleanUrl(url);
    if (!shIsArticle(url)) return Response.error("URL bài viết Sohu không hợp lệ.");
    var res = shFetch(url, { method: "GET" });
    if (!res || !res.ok) return Response.error("Cannot load: " + (res ? res.status : ""));
    var doc = res.html();
    var article = doc.select("article#mp-editor, #mp-editor, #articleContent, article.article, article").first();
    var isVideoPage = doc.select("#mainVideoContent").size() > 0;
    var pageVideo = "";
    if (isVideoPage) {
        article = doc.select("#articleBrief").first();
        pageVideo = shPageVideo(doc);
    }
    if (!isVideoPage && !shTrim(article.text()) && !article.select("img, iframe, video, audio, .place_video[data-bid]").size()) {
        return Response.error("Không tìm thấy nội dung văn bản của bài viết Sohu.");
    }

    var hasSohuVideo = article.select(".place_video[data-bid]").size() > 0;
    article.select("script, style, .lookall-box, .statement, footer, #articleTransfer, .bottom-relate-wrap").remove();
    article.select("a#backsohucom, a[href*='strategyid=00001']").remove();
    var images = article.select("img");
    var imageIndex = 0;
    // The bridge exposes attribute getters only; rewrite serialized opening tags.
    var content = String(article.html()).replace(/<img\b[^>]*>/gi, function (tag) {
        var img = images.get(imageIndex++);
        var src = shImageUrl(String(img.attr("data-src"))) || shImageUrl(String(img.attr("src")));
        if (!src) return "";
        tag = tag.replace(/\s(?:src|data-src)="[^"]*"/gi, "");
        return tag.replace(/^<img\b/i, '<img src="' + src.replace(/&/g, "&amp;") + '"');
    });
    // Keep the full text beneath the expand button, removing its hiding attributes.
    content = content.replace(/<[a-z][a-z0-9]*\b[^>]*\bclass="[^"]*\b(?:hidden-content|article-hide)\b[^"]*"[^>]*>/gi, function (tag) {
        return tag.replace(/\s(?:class|style)="[^"]*"/gi, "");
    });
    if (hasSohuVideo) content += '<p><a href="' + url + '">在搜狐页面播放视频</a></p>';
    if (isVideoPage) content = pageVideo + (content ? '<p>' + content + '</p>' : '') + '<p><a href="' + url + '">在搜狐页面播放视频</a></p>';

    var authorEl = doc.select(".article-info [data-role=original-link] a, .article-info a").first();
    var author = authorEl ? shTrim(authorEl.text()) : "";
    if (!author) author = shTrim(doc.select(".subscribe-author .author-name").text());
    var time = shMeta(doc, "meta[itemprop=datePublished]") || shMeta(doc, "meta[property=og:release_date]");
    if (!time) time = shTrim(doc.select("#news-time, .article-info .time, .article-info .timer").text());
    var tags = [];
    var keywords = shMeta(doc, "meta[name=keywords]").split(/[,，]/);
    for (var k = 0; k < keywords.length; k++) {
        var tag = shTrim(keywords[k]);
        if (tag && tags.indexOf(tag) === -1) tags.push(tag);
    }

    return Response.success({
        name: shTitleFromDoc(doc),
        author: author,
        cover: shImageUrl(shMeta(doc, "meta[property=og:image]")),
        time: time,
        edited_time: shMeta(doc, "meta[itemprop=dateUpdate]"),
        source_name: "搜狐",
        tags: tags,
        content: shEmbeddedHtml(shSohuVideos(content, url)),
        content_format: "html"
    });
}
