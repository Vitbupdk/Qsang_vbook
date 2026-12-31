function execute(input) {
    var ids = String(input || "").split(":");
    if (!/^\d+$/.test(ids[0])) return Response.error("Không xác định được tác giả.");

    var response = fetch("https://app.jjwxc.org/androidapi/authorColumn?authorid=" + ids[0], {
        headers: {"User-Agent": "okhttp/3.12.1", "versionCode": "486", "source": "android"}
    });
    if (!response || !response.ok) return Response.error("Không tải được truyện cùng tác giả.");
    var json = response.json();
    var groups = json.novellist;
    if (!groups) return Response.error("Nguồn không trả danh sách tác phẩm.");

    var books = [];
    var seen = {};
    var names = Array.isArray(groups) ? [""] : Object.keys(groups);
    for (var i = 0; i < names.length; i++) {
        var rows = Array.isArray(groups) ? groups : groups[names[i]];
        if (!Array.isArray(rows)) continue;
        for (var j = 0; j < rows.length; j++) {
            var item = rows[j];
            var id = String(item.novelid || "");
            if (!id || id === ids[1] || seen[id] || !item.novelname) continue;
            seen[id] = true;
            books.push({
                name: item.novelname,
                link: "https://www.jjwxc.net/onebook.php?novelid=" + id,
                cover: item.ebookurl || item.localImg || "",
                author: item.authorname || json.authorName || "",
                description: [item.novelstep, item.novelSizeformat, item.novelintroshort].filter(function (value) { return !!value; }).join(" · "),
                host: "https://www.jjwxc.net"
            });
        }
    }
    return Response.success(books);
}
