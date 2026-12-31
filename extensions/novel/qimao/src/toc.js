load('config.js');
load('crypto.js');
function execute(url) {
    url = normalizeUrl(url);
    var uid = parseBookId(url);
    if (!uid) return Response.error("Không xác định được book id.");

    var sign = CryptoJS.MD5("id=" + uid + SIGN_KEY).toString();
    var response = fetch(API_KS_HOST + "/api/v1/chapter/chapter-list?id=" + uid + "&sign=" + sign, {
        method: "GET",
        headers: getCommonHeaders()
    });
    if (!response || !response.ok) return Response.error("Không tải được mục lục.");
    var payload;
    try { payload = readApiData(response); }
    catch (error) { return Response.error(String(error)); }
    var list = [];
    var chapters = payload.chapter_lists;
    if (!Array.isArray(chapters)) return Response.error("Danh sách chương Qimao không hợp lệ.");
    var agent = String(payload.reader_type) === "4" ? "1" : "0";
    chapters.forEach(function(chapter) {
        list.push({
            name: chapter.title,
            url: API_BC_HOST + "/chapter?chapterId=" + chapter.id + "&id=" + uid + "&reader_agent=" + agent + (chapter.content_md5 ? "&content_md5=" + encodeURIComponent(chapter.content_md5) : ""),
            host: BASE_URL
        });
    });
    return Response.success(list);
}
