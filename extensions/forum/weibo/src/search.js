load("config.js");

function execute(key, page) {
    page = page || "1";
    key = wbTrim(key);
    if (!key) return Response.success([], "");
    if (/^@.*@$/.test(key)) {
        return Response.error("Chế độ Forum chỉ mở bài đăng. Hãy tìm nội dung hoặc #chủ đề# thay vì tài khoản.");
    }
    if (/^%.*%$/.test(key)) {
        return Response.error("VBook chưa mở được cộng đồng Weibo. Hãy tìm bài đăng bằng từ khóa hoặc #chủ đề#.");
    }
    // Type 38 lists topics. Use the post search linked by the topic card.
    var container = /^#.+#$/.test(key) ? "231522type=1&t=10&q=" + key : "100103type=1&q=" + key + "&t=";
    var url = wbContainerUrl(container, page);
    return wbListResult(wbFetchJson(url), page);
}
