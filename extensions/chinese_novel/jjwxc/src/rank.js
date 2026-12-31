function execute(input) {
    var url;
    if (input === "daily") {
        var day = typeof NEW_BOOK_DAY !== "undefined" ? String(NEW_BOOK_DAY).trim() : "";
        if (!day) day = new Date(new Date().getTime() + 8 * 3600000).toISOString().slice(0, 10);
        var date = new Date(day + "T00:00:00Z");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
            return Response.error("Ngày xem bảng truyện mới phải hợp lệ, theo dạng YYYY-MM-DD.");
        }
        url = "https://app-cdn.jjwxc.com/bookstore/favObservationByDate?day=" + day + "&use_cdn=1&version=21";
    } else {
        if (["yq", "dm", "tr", "nocp_plus", "bh"].indexOf(input) < 0) return Response.error("Bảng xếp hạng không hợp lệ.");
        url = "https://app.jjwxc.org/app.jjwxc/android/reading/TopOneHundred/getRankData?versionCode=389&type=" + input;
    }
    var response = fetch(url, { headers: { "User-Agent": "Mozilla/5.0 JINJIANG-Android", "versioncode": "389", "versiontype": "reading" } });
    if (!response.ok) return Response.error("Không tải được bảng truyện Tấn Giang.");
    var json = response.json();
    var rows = json.data && (input === "daily" ? json.data.list : json.data.ranks);
    if (String(json.code) !== "200" || !Array.isArray(rows)) return Response.error("Dữ liệu bảng truyện không hợp lệ.");
    var books = [];
    rows.forEach(function (item) {
        var id = item.novelId || item.novelid;
        var name = item.novelName || item.novelname;
        if (!id || !name) return;
        var cover = String(item.novel_cover || item.cover || item.localImg || item.local_img || item.ebookurl || "");
        if (cover.indexOf("//") === 0) cover = "https:" + cover;
        if (!/^https?:\/\//.test(cover)) cover = "https://i9-static.jjwxc.net/novelimage.php?novelid=" + id;
        books.push({ name: String(name), detail: String(item.authorName || item.authorname || ""),
            description: String(item.novelIntroShort || item.novelintroshort || ""), cover: cover,
            link: "https://www.jjwxc.net/onebook.php?novelid=" + id, host: "https://www.jjwxc.net" });
    });
    return Response.success(books, "");
}
