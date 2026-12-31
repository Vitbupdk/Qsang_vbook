function jjSearch526(path, params) {
    var body = CryptoJS.DES.encrypt(JSON.stringify(params), CryptoJS.enc.Utf8.parse("KW8Dvm2N"), {
        iv: CryptoJS.enc.Utf8.parse("1ae2c94b")
    }).toString();
    var response = fetch("https://android.jjwxc.com/app.jjwxc/android/reading/NovelSearch/" + path, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8",
            "User-Agent": "Mozilla/5.0 (Linux; Android13; Pixel7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/104.0.5112.97 Mobile Safari/537.36/JINJIANG-Android/526(Pixel7;androidApi/33;Scale/2.75;isHarmonyOS/false)",
            "Referer": "https://android.jjwxc.net/?v=526",
            "versionCode": "526", "Version-Code": "526", "source": "android", "versiontype": "reading"
        },
        body: body,
        timeout: 10000
    });
    if (!response.ok) return null;
    try {
        var json = response.json();
        return String(json.code) === "200" && json.data && Array.isArray(json.data.items) ? json.data : null;
    } catch (e) { return null; }
}

function jjBook(item) {
    var id = item.novelid || item.novelId;
    var name = item.novelname || item.novelName;
    if (!id || !name) return null;
    var cover = item.cover || item.localImg || "";
    if (/^\/\//.test(cover)) cover = "https:" + cover;
    return {
        name: name,
        link: "https://www.jjwxc.net/onebook.php?novelid=" + id,
        cover: /^https?:\/\//.test(cover) ? cover : "https://i9-static.jjwxc.net/novelimage.php?novelid=" + id,
        author: item.authorname || item.authorName || "",
        description: item.novelintroshort || item.novelIntroShort || "",
        host: "https://www.jjwxc.net"
    };
}

function jjHasMore(data, page) {
    var size = Number(data.page_size) || 20;
    var total = Number(data.total || data.count);
    return data.items.length && (total > 0 ? page * size < total : data.items.length >= size);
}

function jjSearchPage(data, page, prefix, matches) {
    var books = (matches || data.items).map(jjBook).filter(function (book) { return !!book; });
    return Response.success(books, jjHasMore(data, page) ? prefix + (page + 1) : "");
}
