load('config.js');

function execute(url) {
    url = normalizeUrl(url);
    var response = fetch(url);
    if (response && response.ok) {
        var doc = response.html();
        var coverImg = absoluteUrl(doc.select(".item > a > img").first().attr("src"));
        var charNums = doc.select("div.item > div > h1 > i").first().text();
        var status = doc.select("div.item > div > p:nth-child(2) > span:nth-child(1)").first().text();
        var category = doc.select("div.item > div > p:nth-child(2) > span:nth-child(2)").first().text();
        var authorElement = doc.select("div.item > div > p:nth-child(3) > a").first();
        var author = authorElement.text()
            .replace(/^作者[：:]\s*/, "")
            .trim();
        var authorPath = authorElement.attr("href") + "";
        var latestChapter = "";
        var latestItems = doc.select(".itemtxt ul li");
        if (latestItems.size() > 0) {
            latestChapter = latestItems.first().select("a[href]").text() + "";
        }
        var updateTime = doc.select("#dir > span").text() + "";
        updateTime = updateTime.replace(/^更新时间[：:]\s*/, "").trim();
        var detail = "作者：" + author + '<br>' + "分类：" + category + '<br>' + "状态：" + status + '<br>' + "字数：" + charNums;
        if (latestChapter) detail += '<br>' + "最新章节：" + latestChapter;
        if (updateTime) detail += '<br>' + "更新时间：" + updateTime;
        var relatedPath = "";
        doc.select(".menu a[href]").forEach(function(e) {
            if (e.text().trim() === category) {
                relatedPath = e.attr("href");
            }
        });
        if (category && !relatedPath) {
            var categories = fetch(BASE_URL + "/fenlei/");
            if (categories && categories.ok) {
                var links = categories.html().select(".fenlei li a[href]");
                for (var i = 0; i < links.size(); i++) {
                    var link = links.get(i);
                    if ((link.text() + "").replace(/\(\d+部\)\s*$/, "").trim() === category) {
                        relatedPath = link.attr("href") + "";
                        break;
                    }
                }
            }
        }
        var suggests = [];
        if (authorPath) {
            suggests.push({
                title: "同作者小说",
                input: absoluteUrl(authorPath),
                script: "gen.js"
            });
        }
        if (relatedPath) {
            suggests.push({
                title: "相关小说",
                input: relatedPath,
                script: "gen.js"
            });
        }
        var genres = [];
        if (category && relatedPath) {
            genres.push({
                title: category,
                input: relatedPath,
                script: "gen.js"
            });
        }
        return Response.success({
            name: doc.select(".itemtxt > h1 > a").text(),
            cover: coverImg,
            author: author,
            description: doc.select(".des.bb").first().text(),
            detail: detail,
            ongoing: status.indexOf("完结") < 0,
            host: BASE_URL,
            genres: genres,
            suggests: suggests
        });
    }
    return Response.error("Không thể tải thông tin truyện");
}
