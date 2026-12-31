load('config.js');

function execute() {
    var response = fetch(BASE_URL);
    if (!response.ok) {
        return null;
    }
    var doc = response.html();

    var result = [];
    doc.select(".sidebar-tags a").forEach(function (e) {
        var title = e.text().trim();
        var href = e.attr("href");

        result.push({
            title: title,
            input: absoluteUrl(href),
            script: "gen.js"
        });
    });

    return Response.success(result);
}
