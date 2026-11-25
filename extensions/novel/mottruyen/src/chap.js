// chap.js — doc noi dung chuong qua /api/v1/story/{storyId}/chapter/{chapterNumber}.
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var ref = mtExtractChapterRef(url);

    // Phong thu chuong khoa ngay tu dau, khong gui them request.
    if (ref.locked) {
        return Response.error("Chương này bị khóa hoặc cần trả phí — extension chỉ hỗ trợ nội dung miễn phí.");
    }
    if (!ref.storyId || !ref.chapterNum) {
        return Response.error("URL chương không hợp lệ (thiếu mã truyện hoặc số chương): " + url);
    }

    var apiUrl = API_BASE + "/api/v1/story/" + ref.storyId + "/chapter/" + ref.chapterNum;
    var res = mtFetchJson(apiUrl);
    if (!res.ok) return Response.error(res.error);

    var d = res.data;
    if (!d) {
        return Response.error("Không nhận được dữ liệu chương: " + url);
    }
    if (mtIsLocked(d)) {
        return Response.error("Chương này bị khóa hoặc cần trả phí — extension chỉ hỗ trợ nội dung miễn phí.");
    }

    var rawContent = d.content ? String(d.content) : "";
    var plain = cleanText(rawContent.replace(/<[^>]+>/g, " "));
    if (!rawContent || !plain || plain.toLowerCase() === "không tìm thấy" || plain.length < 10) {
        return Response.error("Không đọc được nội dung chương (chương trống hoặc không tồn tại): " + url);
    }

    var cleaned = cleanHtml(rawContent);
    if (!cleaned) {
        return Response.error("Nội dung chương sau làm sạch bị rỗng: " + url);
    }

    return Response.success(cleaned, mtFormatChapterName(d));
}
