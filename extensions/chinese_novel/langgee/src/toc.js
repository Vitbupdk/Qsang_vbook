load('config.js');

function execute(url) {
    var bookId = getQuery(url, "book_id");
    var source = getQuery(url, "source");
    var tab = getQuery(url, "tab") || "小说";
    if (!bookId || !source) return Response.error("Liên kết truyện không hợp lệ");

    var variable = encodeURIComponent(JSON.stringify({ custom: "" }));
    var path = "/catalog?book_id=" + encodeURIComponent(bookId)
        + "&source=" + encodeURIComponent(source)
        + "&tab=" + encodeURIComponent(tab)
        + "&variable=" + variable;
    var json = parseApi(apiRequest(path, "POST", { html: "" }));
    if (!json || Number(json.code) !== 0 || !Array.isArray(json.data)) {
        return Response.error(errorMessage(json, "Không thể tải danh sách chương"));
    }

    var data = [];
    json.data.forEach(function(item) {
        var title = item && item.title ? String(item.title).trim() : "";
        var isVolumeTitle = /^第[^章]{1,12}卷(?:\s|$)/.test(title);
        if (!item || item.source === "卷" || item.is_volume || !item.item_id || isVolumeTitle || title === "版权信息页") return;
        data.push({
            name: title,
            url: BASE_URL + "/vbook/content?book_id=" + encodeURIComponent(bookId)
                + "&item_id=" + encodeURIComponent(item.item_id)
                + "&source=" + encodeURIComponent(item.source || source)
                + "&tab=" + encodeURIComponent(item.tab || tab)
                + "&chapter_title=" + encodeURIComponent(title),
            host: BASE_URL,
            pay: String(item.is_pay) === "true" || String(item.is_pay) === "1",
            lock: false
        });
    });
    if (!data.length) return Response.error("Nguồn trả mục lục trống. Với truyện hội viên, hãy kiểm tra qttoken và quyền VIP/SVIP.");
    return Response.success(data);
}
