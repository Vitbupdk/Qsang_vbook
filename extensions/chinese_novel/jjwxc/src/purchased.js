load("auth.js");
load("crypto.js");

function execute(input, page) {
    var token = jjToken();
    if (!token) return jjLoginError(false);

    var currentPage = parseInt(page || "1", 10);
    if (!isFinite(currentPage) || currentPage < 1) currentPage = 1;
    var pageSize = 100;
    var offset = (currentPage - 1) * pageSize;
    var unixSeconds = Math.floor(new Date().getTime() / 1000);
    var url = "https://app.jjwxc.org/app.jjwxc/android/reading/VipService/vipNovelList" +
        "?versionCode=467" +
        "&offset=" + offset +
        "&limit=" + pageSize +
        "&notconcerns=0" +
        "&get_total=" + currentPage;
    var response = fetch(url, {
        headers: {
            "User-Agent": "Mozilla/5.0 (Linux; Android 16) JINJIANG-Android/467",
            "versionCode": "467",
            "versioncode": "467",
            "versiontype": "reading",
            "source": "android",
            "sign": buildHeaderSign(token, unixSeconds)
        }
    });

    if (response && Number(response.status) === 401) return jjLoginError(true);
    if (!response || !response.ok) return Response.error("Không tải được kệ đã mua.");

    var json;
    try { json = JSON.parse(String(response.text() || "")); } catch (e) {
        return Response.error("Dữ liệu kệ đã mua không hợp lệ.");
    }

    if (String(json.code) === "1004") return jjLoginError(true);
    var rows = findBookList(json);
    if (!rows.length && json.message) return Response.error(String(json.message));

    var data = [];
    for (var i = 0; i < rows.length; i++) {
        var item = rows[i] || {};
        var novelId = item.novelId || item.novelid || "";
        var name = item.novelName || item.novelname || "";
        if (!novelId || !name) continue;

        var description = [];
        var latest = item.renewChapterName || item.chapternameNewest || item.chapterNameNewest || "";
        var updateTime = item.chapterdateNewest || item.renewDate || "";
        var progress = item.buytotal || item.buyTotal || item.subscription_rate || "";
        if (latest) description.push("最新：" + latest);
        if (updateTime) description.push("更新：" + updateTime);
        if (progress) description.push("已购：" + progress);

        data.push({
            name: String(name),
            detail: String(item.authorName || item.authorname || ""),
            description: description.join(" · "),
            cover: normalizeCover(item.cover || item.novelCover || item.localImg || item.ebookurl || "", novelId),
            link: "https://www.jjwxc.net/onebook.php?novelid=" + encodeURIComponent(novelId),
            host: "https://www.jjwxc.net"
        });
    }

    var next = rows.length >= pageSize ? String(currentPage + 1) : "";
    return Response.success(data, next);
}

function findBookList(json) {
    if (!json || typeof json !== "object") return [];
    if (json instanceof Array) {
        for (var i = 0; i < json.length; i++) {
            var item = json[i] || {};
            if (item.novelName || item.novelname) return json;
        }
        for (var j = 0; j < json.length; j++) {
            var nestedArray = findBookList(json[j]);
            if (nestedArray.length) return nestedArray;
        }
        return [];
    }
    for (var key in json) {
        if (!Object.prototype.hasOwnProperty.call(json, key)) continue;
        var nested = findBookList(json[key]);
        if (nested.length) return nested;
    }
    return [];
}

function normalizeCover(url, novelId) {
    var text = String(url || "").trim();
    if (!text || /(?:postimg|bmp|alicdn)\./i.test(text)) {
        return "https://i9-static.jjwxc.net/novelimage.php?novelid=" + encodeURIComponent(novelId);
    }
    if (text.indexOf("//") === 0) return "https:" + text;
    return text;
}
