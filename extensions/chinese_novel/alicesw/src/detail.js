// detail.js — chi tiet truyen alicesw (/books/<book_no> hoac /novel/<id>.html).
// Trich thong tin tu SSR HTML cua trang chi tiet + book_id noi bo cho comments.
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function execute(url) {
    url = buildAbsoluteUrl(toWww(url));
    if (!url) return Response.error("Đường dẫn truyện không hợp lệ");
    var response = fetchPage(url);
    if (!response.ok) return Response.error("Không tải được trang truyện (HTTP " + response.status + ")");
    var rawHtml = safeString(response.text());
    var doc = response.html();

    var nameEl = safeFirst(doc.select("main h1"));
    if (!nameEl) nameEl = safeFirst(doc.select("h1"));
    var name = nameEl ? cleanText(nameEl.text()) : "";
    if (!name) return Response.error("Không đọc được tên truyện");

    var authorEl = safeFirst(doc.select("a[href*='scope=author']"));
    var author = authorEl ? cleanText(authorEl.text()) : "";

    var coverEl = safeFirst(doc.select(".book-cover img"));
    var cover = coverEl ? resolveCoverUrl(coverEl.attr("src")) : "";

    var descEl = safeFirst(doc.select("#book-summary"));
    if (!descEl) descEl = safeFirst(doc.select("[data-detail-block='intro'] p"));
    var description = descEl ? safeString(descEl.text()) : "";

    var genres = [];
    var seenGenre = {};
    var catLinks = doc.select("a[href*='category=']");
    var catNames = [];
    for (var i = 0; i < catLinks.size(); i++) {
        var cLink = catLinks.get(i);
        var cHref = safeString(cLink.attr("href"));
        var cTitle = cleanText(cLink.text());
        if (cTitle && cHref && !seenGenre["cat:" + cTitle]) {
            seenGenre["cat:" + cTitle] = true;
            catNames.push(cTitle);
            genres.push({
                title: cTitle,
                input: cHref,
                script: "gen.js"
            });
        }
    }

    var tagEls = doc.select(".work-tags a.work-tag");
    for (var k = 0; k < tagEls.size(); k++) {
        var t = tagEls.get(k);
        var tHref = safeString(t.attr("href"));
        var tTitle = cleanText(t.text()).replace(/^#/, "");
        if (tTitle && tHref && !seenGenre["tag:" + tTitle]) {
            seenGenre["tag:" + tTitle] = true;
            genres.push({
                title: tTitle,
                input: buildAbsoluteUrl(tHref),
                script: "suggest1.js"
            });
        }
    }

    var completedEl = safeFirst(doc.select("[data-tone='completed']"));
    var ongoing = !completedEl;
    if (ongoing) {
        var badgeText = cleanText(doc.select("[data-tone]").text());
        if (badgeText.indexOf("已完结") !== -1) ongoing = false;
    }

    var detailLines = [
        "书名：" + name,
        "作者：" + (author || "未知")
    ];
    if (catNames.length > 0) detailLines.push("分类：" + catNames.join(" / "));
    detailLines.push("状态：" + (ongoing ? "连载中" : "已完结"));

    var bookId = extractBookIdFromHtml(rawHtml);
    var comments = [];
    if (bookId) {
        comments.push({
            title: "Bình luận",
            input: BASE_URL + "/api/v1/comments?target_type=book&target_id=" + bookId + "&limit=20",
            script: "comment.js"
        });
    }

    return Response.success({
        name: name,
        cover: cover,
        author: author,
        description: description,
        detail: detailLines.join("<br>"),
        ongoing: ongoing,
        genres: genres,
        comments: comments,
        host: BASE_URL
    });
}
