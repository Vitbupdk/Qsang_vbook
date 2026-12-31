load('config.js');

function execute() {
    var response = fetch(BASE_URL + "/fenlei/");
    if (!response || !response.ok) {
        return Response.error("Không thể tải danh sách thể loại");
    }

    var data = [];
    var seen = {};
    var elements = response.html().select(".fenlei li a[href]");
    for (var i = 0; i < elements.size(); i++) {
        var element = elements.get(i);
        var href = element.attr("href") + "";
        var categoryUrl = absoluteUrl(href);
        if (!categoryUrl || seen[categoryUrl]) continue;
        seen[categoryUrl] = true;

        var input = categoryUrl;
        if (input.indexOf(BASE_URL) === 0) {
            input = input.substring(BASE_URL.length);
        }
        if (input.indexOf("/") !== 0) input = "/" + input;

        data.push({
            title: (element.text() + "").replace(/\(\d+部\)\s*$/, "").trim(),
            input: input,
            script: "gen.js"
        });
    }

    if (data.length === 0) {
        return Response.error("Không tìm thấy thể loại");
    }
    return Response.success(data);
}
