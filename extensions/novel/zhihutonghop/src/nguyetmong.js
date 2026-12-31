function nguyetMongProps(doc) {
    var raw = doc.select('script[data-page="app"][type="application/json"]').html();
    return raw ? JSON.parse(String(raw)).props : null;
}

function nguyetMongItems(items) {
    var data = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        data.push({ name: item.title, link: "https://nguyetmongthu.com/truyen/" + item.slug, cover: item.cover_url || "", host: "https://nguyetmongthu.com" });
    }
    return data;
}

function nguyetMongDetail(url) {
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var props = nguyetMongProps(response.html());
    if (!props || !props.novel) return Response.error("Không đọc được thông tin Nguyệt Mộng Thư");
    var novel = props.novel;
    return Response.success({ name: novel.title, cover: novel.cover_url || "", author: novel.author ? novel.author.name : "", description: novel.synopsis || "", ongoing: novel.status !== "completed", type: "novel", format: "novel", url: "https://nguyetmongthu.com/truyen/" + novel.slug });
}
