load("config.js");

function execute(input, page) {
    page = page || "1";
    var number = parseInt(page, 10);
    if (!(number >= 1)) return Response.error("Trang danh sách không hợp lệ.");
    var items = [];
    var json;
    var i;
    if (input === "@cold" || input === "@graphic") {
        var type = input === "@cold" ? "knowledgelist" : "list";
        json = bkJson(BASE_URL + "/api/vbaike/" + type + "?count=8&page=" + number + "&keyWord=");
        if (!json) return Response.error(BAIKE_ERROR);
        if (!Array.isArray(json)) return Response.error("Danh sách V百科 đã thay đổi cấu trúc.");
        for (i = 0; i < json.length; i++) {
            var entry = json[i];
            var url = input === "@cold" ? entry.link : BASE_URL + "/vbaike/" + encodeURIComponent(entry.title) + "/" + entry.itemId;
            bkAddItem(items, entry.title, url, entry.pic || entry.titlePhoto, entry.desc);
            var item = items[items.length - 1];
            if (item && item.link === normalizeUrl(url)) {
                item.author = bkText(entry.author || (entry.team && entry.team.title));
                item.time = bkText(entry.publishTime);
            }
        }
        var total = json.length ? Number(json[0].total) : 0;
        var next = items.length && json.length === 8 && (!total || number * 8 < total) ? String(number + 1) : "";
        return Response.success(items, next);
    }
    if (number !== 1) return Response.success([], "");
    if (input === "@history") {
        var now = new Date();
        var month = ("0" + (now.getMonth() + 1)).slice(-2);
        var day = ("0" + now.getDate()).slice(-2);
        json = bkJson("https://baikebcs.cdn.bcebos.com/cms/home/eventsOnHistory/" + month + ".json");
        if (!json) return Response.error(BAIKE_ERROR);
        var days = json[month];
        var entries = days && days[month + day];
        if (!Array.isArray(entries)) return Response.error("Không có dữ liệu lịch sử cho ngày hôm nay.");
        for (i = 0; i < entries.length; i++) {
            var event = entries[i];
            var title = bkText(Html.parse(String(event.title)).text());
            var description = Html.parse(bkText(event.desc)).text();
            bkAddItem(items, event.year + "年 · " + title, event.link, typeof event.cover === "string" ? event.cover : "", description);
        }
    } else if (input === "@science" || input === "@art" || input === "@feiyi") {
        var response = bkFetch(BASE_URL + "/" + input.substring(1));
        if (!response || !response.ok) return Response.error("Không tải được chuyên mục Baidu Baike.");
        var doc = response.html();
        doc.select("a[href*=/item/]").forEach(function (link) {
            var url = normalizeUrl(link.attr("href"));
            if (!url) return;
            var match = url.match(/\/item\/([^/?#]+)/);
            var title = bkText(link.text());
            if (match) {
                try { title = decodeURIComponent(match[1]); } catch (decodeError) {}
            }
            var image = link.select("img:not(.stage-bg)");
            bkAddItem(items, title, url, image.attr("data-src") || image.attr("src"), "");
        });
        if (!items.length) return Response.error("Không tìm thấy mục từ công khai trong chuyên mục này. Hãy kiểm tra/xác minh Baidu trong trình duyệt VBook.");
    } else {
        return Response.error("Chuyên mục Baidu Baike không hợp lệ.");
    }
    return Response.success(items, "");
}
