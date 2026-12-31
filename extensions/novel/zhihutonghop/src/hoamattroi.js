function hoaMatTroiItems(doc) {
    var data = [];
    var seen = {};
    doc.select(".novel-card, .archive-item").forEach(function(item) {
        var links = item.select("h2 a, a[href]");
        var link = item.attr("href") || links.attr("href");
        var name = item.select(".novel-title, .item-title").text().trim();
        if (!link || !name || seen[link]) return;
        seen[link] = true;
        data.push({ name: name, link: link, cover: item.select("img").attr("src"), host: "https://hoamattroi.site" });
    });
    return data;
}
