load("config.js");
function execute(url) {
    var res = fetch(absoluteUrl(url));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var data = [], seen = {};
    res.html().select(".tab-content a[href*='/chuong-']").forEach(function(a) {
        var link = absoluteUrl(a.attr("href")).replace(/[?#].*$/, ""), match = link.match(/\/chuong-(\d+)\//);
        if (!match || seen[link]) return;
        seen[link] = true;
        data.push({name: a.text().trim() || "Chương " + match[1], url: link, host: BASE_URL});
    });
    data.sort(function(a, b) { return parseInt(a.url.match(/\/chuong-(\d+)\//)[1], 10) - parseInt(b.url.match(/\/chuong-(\d+)\//)[1], 10); });
    return data.length ? Response.success(data) : Response.error("Không tìm thấy mục lục");
}
