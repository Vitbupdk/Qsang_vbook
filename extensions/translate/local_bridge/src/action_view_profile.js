load('helper.js');

function execute() {
    var book = safeGetBookInfo();
    if (!book || !book.id) {
        return Response.error("Không xác định được sách hiện tại (chỉ chạy trong ngữ cảnh sách).");
    }

    var outcome = fetchBridge("/books/" + encodeURIComponent(book.id) + "/profile", {
        method: "GET",
        timeout: 15000
    });

    if (!outcome || !outcome.ok) {
        var errMsg = mapMultiFetchError(outcome);
        logMessage("[Profiler] Lỗi đọc hồ sơ: " + errMsg);
        return Response.error(errMsg);
    }

    logMessage("[Profiler] Đang xem từ: " + outcome.endpoint.label + " (" + outcome.endpoint.url + ")");
    var res = outcome.res;
    var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
    if (!data || data.ok !== true) {
        return Response.error("Phản hồi GET /books/{id}/profile không hợp lệ.");
    }

    if (!data.profile) {
        var emptyMsg = "Truyện '" + (book.title || book.id) + "' chưa có hồ sơ riêng trên " + outcome.endpoint.label + " (Glossary hiện có: " + (data.glossary_count || 0) + "). Hãy bấm 'Lập Glossary & Prompt truyện (Model cao)' trước.";
        logMessage("[Profiler] " + emptyMsg);
        return Response.success(emptyMsg);
    }

    var p = data.profile;
    logMessage("=== HỒ SƠ TRUYỆN: " + (p.title || book.title || book.id) + " ===");
    logMessage("Model lập: " + (p.model_used || "n/a") + " | Chương mẫu: " + (p.source_chapters || 0));
    logMessage("Văn phong gợi ý: " + (p.suggested_style || "chưa đặt") + " | Số từ Glossary: " + (data.glossary_count || 0));
    if (p.summary) {
        logMessage("Tóm tắt: " + p.summary);
    }
    if (p.book_prompt) {
        logMessage("Prompt riêng:\n" + p.book_prompt);
    }

    var shortMsg = "[" + outcome.endpoint.label + "] Hồ sơ '" + (p.title || book.title || book.id) + "': " +
        (data.glossary_count || 0) + " từ Glossary | style: " + (p.suggested_style || "n/a") +
        " | prompt: " + String(p.book_prompt || "").length + " ký tự.";
    return Response.success(shortMsg);
}
