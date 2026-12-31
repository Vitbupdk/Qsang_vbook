load('libs.js');
load('config.js');

function execute(url) {
    var gbkEncode = function (s) {
        load('gbk.js');
        return GBK.encode(s);
    }

    var book_id = bookId(url);
    if (!book_id) return Response.error("Không tìm thấy ID truyện");
    url = normalizeUrl("/book/" + book_id + ".htm");

    var response = fetch(url, { headers: HEADERS });

    if (response.ok) {
        var html = response.text('gbk') + "";
        var doc = Html.parse(html);

        var novelTitle = doc.select('meta[property="og:novel:book_name"]').attr("content") || "";
        var newChap = doc.select('meta[property="og:novel:latest_chapter_name"]').attr("content") || "";
        var author = doc.select('meta[property="og:novel:author"]').attr("content") || "";
        if (!novelTitle || !author) return loadError("thông tin truyện");
        var novelCategory = doc.select('meta[property="og:novel:category"]').attr("content") || "";
        var status = doc.select('meta[property="og:novel:status"]').attr("content") || "";
        var updateTime = (doc.select('meta[property="og:novel:update_time"]').attr("content") || "").replace(/\d\d:\d\d:\d\d/g, "");
        var categoryIds = {
            "玄幻魔法": "1",
            "修真武侠": "2",
            "言情小说": "3",
            "历史军事": "4",
            "游戏竞技": "5",
            "科幻空间": "6",
            "悬疑惊悚": "7",
            "同人小说": "8",
            "都市小说": "9",
            "官场职场": "10",
            "穿越时空": "11",
            "青春校园": "12"
        };
        var genres = [];
        var genreSeen = {};
        var categoryId = categoryIds[novelCategory];
        if (categoryId) {
            var statusId = status === "全本" ? "1" : "2";
            genres.push({
                title: novelCategory,
                input: "/novels/monthvisit_" + categoryId + "_" + statusId + "_{{page}}.htm",
                script: "gen.js"
            });
            genreSeen[novelCategory] = true;
        }
        var tagsMatch = html.match(/\btags\s*:\s*(['"])(.*?)\1/);
        var tags = tagsMatch ? tagsMatch[2].split("|") : [];
        tags.forEach(function (value) {
            var tag = (value || "")
                .replace(/<br\s*\/?>/gi, "")
                .replace(/<[^>]+>/g, "")
                .replace(/\s+/g, " ")
                .trim();
            if (!tag || genreSeen[tag]) return;
            genreSeen[tag] = true;
            genres.push({
                title: tag,
                input: "/tag/" + encodeURIComponent(tag) + "/",
                script: "gen2.js"
            });
        });
        var cover = doc.select('meta[property="og:image"]').attr("content") || String.format(
            '{0}/files/article/image/{1}/{2}/{2}s.jpg',
            CDN_URL,
            Math.floor(book_id / 1000),
            book_id
        );

        doc.select(".navtxt p:matchesOwn(^小说关键词)").remove();
        return Response.success({
            name: novelTitle,
            url: url,
            type: "novel",
            format: "novel",
            ongoing: status !== "全本",
            cover: cover,
            author: author,
            genres: genres,
            description: doc.select(".navtxt").text().replace(/^[\s\u3000]+/, "").replace(/\r?\n+/g, "<br>"),
            detail:
                    "Thể loại: " + novelCategory + '<br>' +
                    "Tình trạng: " + status + '<br>' +
                    "Mới nhất: " + newChap + '<br>' +
                    "Thời gian cập nhật: " + updateTime,
            suggests: [
                {
                    title: "Cùng tác giả",
                    input: "/modules/article/author.php?author=" + gbkEncode(author),
                    script:"suggest.js"
                }
            ],
            host: BASE_URL
        });
    }
    return loadError("thông tin truyện", response.status);
}
