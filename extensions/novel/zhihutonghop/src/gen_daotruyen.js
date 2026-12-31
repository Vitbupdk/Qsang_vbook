function execute(path, page) {
    var pageNo = Math.max(0, parseInt(page || "1", 10) - 1);
    path = path.replace(/([?&])(?:pageNo|pageSize)=[^&]*/g, "$1").replace(/\?&/g, "?").replace(/&&/g, "&").replace(/[?&]$/, "");
    var url = (path.indexOf("http") === 0 ? path : "https://daotruyen.me" + path) + (path.indexOf("?") < 0 ? "?" : "&") + "pageNo=" + pageNo + "&pageSize=8";
    var response = fetch(url, { headers: {
        "accept": "application/json, text/plain, */*",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36",
        "accept-language": "vi,en;q=0.9",
        "referer": "https://daotruyen.me/",
        "origin": "https://daotruyen.me"
    } });
    if (!response.ok) return Response.error("HTTP " + response.status);
    var json = response.json();
    var items = json.content || [];
    var data = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var story = item.story || item;
        var cover = item.imageSrc || story.image || "";
        if (cover && cover.indexOf("http") !== 0) cover = "https://daotruyen.me" + cover;
        data.push({ name: story.name, link: "https://daotruyen.me/api/public/v2/" + (item.slug || story.url), cover: cover, description: latestChapterDescription(item.timeElapsed), host: "https://daotruyen.me" });
    }
    return Response.success(data, json.last === false || json.next === true ? String(pageNo + 2) : "");
}
load("description.js");
