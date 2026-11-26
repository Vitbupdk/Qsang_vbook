// detail.js — chi tiet truyen tu HTML SSR /book/{burl}.html.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('cleanHtml.js');
load('helper.js');

function fkMetaContent(doc, propName) {
    var el = fkFirst(doc.select('meta[property="' + propName + '"]'));
    return el ? cleanText(el.attr("content")) : "";
}

function execute(url) {
    url = normalizeUrl(url);
    var burl = fkExtractBurl(url);
    if (burl && url.indexOf("/read/") !== -1) {
        url = siteOrigin() + "/book/" + burl + ".html";
    }

    var res = fkFetchHtml(url, siteOrigin() + "/");
    if (!res.ok) return Response.error(res.error);
    var doc = res.doc;

    var artWrap = fkFirst(doc.select("#artWrap"));
    var name = fkMetaContent(doc, "og:novel:book_name");
    if (!name && artWrap) name = cleanText(artWrap.attr("data-bname"));
    if (!name) {
        var h1 = fkFirst(doc.select("h1"));
        if (h1) name = cleanText(h1.text());
    }
    if (!name) {
        return Response.error("Không đọc được tên truyện tại trang: " + url);
    }

    var author = fkMetaContent(doc, "og:novel:author");
    if (!author && artWrap) author = cleanText(artWrap.attr("data-aname"));
    if (!author) {
        var authEl = fkFirst(doc.select('.det-info a[href*="/author/"]'));
        if (authEl) author = cleanText(authEl.text());
    }

    var coverRaw = fkMetaContent(doc, "og:image");
    if (!coverRaw && artWrap) coverRaw = artWrap.attr("data-bimg");
    if (!coverRaw) {
        var covImg = fkFirst(doc.select(".det-info .cover img"));
        if (covImg) coverRaw = covImg.attr("src");
    }
    var cover = fkResolveCover(coverRaw);

    var descEl = fkFirst(doc.select(".det-abt"));
    var desc = "";
    if (descEl) {
        desc = cleanHtml(descEl.html());
    }
    if (!desc) {
        desc = fkMetaContent(doc, "og:description");
    }

    var statusText = fkMetaContent(doc, "og:novel:status");
    var wordCount = "";
    var tags = doc.select(".det-info ._tags strong span");
    var i = 0;
    for (i = 0; i < tags.size(); i++) {
        var txt = cleanText(tags.get(i).text());
        if (!statusText && (txt.indexOf("完") !== -1 || txt.indexOf("连载") !== -1)) {
            statusText = txt;
        } else if (!wordCount && txt.indexOf("字") !== -1) {
            wordCount = txt;
        }
    }

    var ongoing = statusText.indexOf("完结") === -1 && statusText.indexOf("完本") === -1;
    var category = fkMetaContent(doc, "og:novel:category");
    if (!category) {
        var catEl = fkFirst(doc.select('.g_bread a[href*="/cate/"]'));
        if (catEl) category = cleanText(catEl.text());
    }
    var updateTime = fkMetaContent(doc, "og:novel:update_time");
    var latestName = fkMetaContent(doc, "og:novel:latest_chapter_name");

    var genres = [];
    if (category) {
        var targetSection = FK_GENRE_SECTIONS[category] ? category : "热门推荐";
        genres.push({
            title: category,
            input: "section:" + targetSection,
            script: "book.js"
        });
    }

    var detailLines = [];
    if (author) detailLines.push("作者：" + author);
    if (statusText) detailLines.push("状态：" + statusText);
    if (wordCount) detailLines.push("字数：" + wordCount);
    if (category) detailLines.push("分类：" + category);
    if (updateTime) detailLines.push("更新：" + updateTime);
    if (latestName) detailLines.push("最新：" + latestName);

    return Response.success({
        name: name,
        author: author,
        cover: cover,
        description: desc,
        detail: detailLines.join("<br>"),
        url: url,
        type: "novel",
        format: "novel",
        ongoing: ongoing,
        nsfw: false,
        locale: "zh_CN",
        genres: genres
    });
}
