function execute(url) {
    var response = fetch(url);
    if (!response || !response.ok) return Response.error("Không tải được danh sách miễn phí.");

    var json;
    try { json = JSON.parse(String(response.text() || "")); } catch (e) {
        return Response.error("Dữ liệu danh sách miễn phí không hợp lệ.");
    }

    var list = [];
    if (json instanceof Array && json.length) {
        list = json[0].data || [];
    } else if (json && json.data) {
        list = json.data instanceof Array ? json.data : (json.data.list || []);
    }

    var data = [];
    for (var i = 0; i < list.length; i++) {
        var item = list[i];
        var novelId = item.novelId || item.novelid || "";
        var name = item.novelName || item.novelname || "";
        if (!novelId || !name) continue;
        var cover = item.cover || item.localImg || "";
        data.push({
            name: String(name),
            detail: String(item.authorName || item.authorname || ""),
            description: String(item.novelIntroShort || item.novelIntroshort || ""),
            cover: String(cover),
            link: "https://www.jjwxc.net/onebook.php?novelid=" + novelId,
            host: "https://www.jjwxc.net"
        });
    }
    return Response.success(data);
}
