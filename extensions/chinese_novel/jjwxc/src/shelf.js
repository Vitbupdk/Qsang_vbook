load("auth.js");
function execute(input, page) {
    var token = jjToken();
    if (!token) return jjLoginError(false);

    var selected = String(localConfig.getItem("SHELF_CLASS") || "Tất cả");
    var folder = /^([0-9]+) \| /.exec(selected);
    if (selected !== "Tất cả" && !folder) return Response.error("Hãy chọn lại thư mục kệ trong cấu hình extension.");
    var classId = folder ? folder[1] : "";
    var sortNames = {"Mặc định": 0, "Mới cập nhật": 1, "Mới thêm vào kệ": 2, "Lượt yêu thích": 3, "Số chữ": 4};
    var order = typeof SHELF_ORDER !== "undefined" ? sortNames[String(SHELF_ORDER)] || 0 : 0;
    var response = requestShelf(token, classId, order);

    if (response && Number(response.status) === 401) return jjLoginError(true);
    if (!response || !response.ok) return Response.error("Không tải được kệ yêu thích Tấn Giang.");

    var json;
    try { json = JSON.parse(String(response.text() || "")); } catch (e) {
        return Response.error("Dữ liệu kệ yêu thích Tấn Giang không hợp lệ.");
    }

    if (String(json.code) === "1004") return jjLoginError(true);
    var payload = json.data || json;
    var rows = json.addData || payload.addData;
    if (!(rows instanceof Array)) {
        var message = json.message || (json.data && json.data.message) || "Token không hợp lệ hoặc đã hết hạn.";
        return Response.error(String(message));
    }

    if (classId !== "") rows = rows.filter(function (book) { return String(book.classId !== undefined ? book.classId : book.classid) === classId; });
    if (order) rows.sort(function (a, b) {
        if (order === 1) return (Date.parse(String(b.chapterdateNewest || "").replace(" ", "T")) || 0) - (Date.parse(String(a.chapterdateNewest || "").replace(" ", "T")) || 0);
        var field = order === 2 ? "favoriteDate" : (order === 3 ? "novelbefavoritedcount" : "original_novelsize");
        return (Number(b[field]) || 0) - (Number(a[field]) || 0);
    });
    var data = [];
    for (var i = 0; i < rows.length; i++) {
        var item = rows[i] || {};
        var novelId = item.novelId || item.novelid || item.novelID || "";
        var name = item.novelName || item.novelname || "";
        if (!novelId || !name) continue;

        var description = [];
        var className = item.className || item.classname || "";
        var latest = item.renewChapterName || item.chapternameNewest || item.chapterNameNewest || "";
        var updateTime = item.chapterdateNewest || item.renewDate || "";
        if (className) description.push("分组：" + className);
        if (latest) description.push("最新：" + latest);
        if (updateTime) description.push("更新：" + updateTime);

        data.push({
            name: String(name),
            detail: String(item.authorName || item.authorname || ""),
            description: description.join(" · "),
            cover: normalizeCover(item.cover || item.novelCover || item.localImg || item.ebookurl || "", novelId),
            link: "https://www.jjwxc.net/onebook.php?novelid=" + encodeURIComponent(novelId),
            host: "https://www.jjwxc.net"
        });
    }

    return Response.success(data);
}

function requestShelf(token, classId, order) {
    var body = "versionCode=313" +
        "&token=" + encodeURIComponent(token) +
        "&order=" + order +
        "&classId=" + encodeURIComponent(classId) +
        "&backupTime=" + String(new Date().getTime());
    return fetch("https://android.jjwxc.net/androidapi/incrementFavorite", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "Mozilla/5.0 (Linux; Android 16) JINJIANG-Android/486",
            "versionCode": "313",
            "versiontype": "reading",
            "source": "android"
        },
        body: body
    });
}

function normalizeCover(url, novelId) {
    var text = String(url || "").trim();
    if (!text || /(?:postimg|bmp|alicdn)\./i.test(text)) {
        return "https://i9-static.jjwxc.net/novelimage.php?novelid=" + encodeURIComponent(novelId);
    }
    if (text.indexOf("//") === 0) return "https:" + text;
    return text;
}
