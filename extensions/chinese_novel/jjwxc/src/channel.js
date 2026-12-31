load("discovery.js");

function execute(channel) {
    var response = fetch("https://android.jjwxc.com/bookstore/getFullPageV1?channel=" + encodeURIComponent(channel) + "&version=22", {
        headers: {versionCode: "526", source: "android", versiontype: "reading"}
    });
    if (!response.ok) return Response.error("Không tải được kênh JJWXC.");
    var json;
    try { json = response.json(); } catch (e) { return Response.error("Dữ liệu kênh JJWXC không hợp lệ."); }
    if (!Array.isArray(json.data)) return Response.error(json.message || "Thiếu dữ liệu kênh JJWXC.");
    var books = [];
    var seen = {};
    json.data.forEach(function (block) {
        if (!block || !Array.isArray(block.data)) return;
        block.data.forEach(function (item) {
            var book = item && jjBook(item);
            if (!book || seen[book.link]) return;
            seen[book.link] = true;
            books.push(book);
        });
    });
    return Response.success(books, "");
}
