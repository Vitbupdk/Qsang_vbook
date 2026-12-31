load('helper.js');

function execute() {
    var book = safeGetBookInfo();
    if (!book || !book.id) {
        return Response.error("Không xác định được sách hiện tại (chỉ chạy trong ngữ cảnh sách).");
    }
    clearBookGlossaryCache(book.id);

    var outcome = fetchBridge("/cache?book_id=" + encodeURIComponent(book.id), {
        method: "DELETE",
        timeout: 10000
    });

    if (!outcome || !outcome.ok) {
        var errMsg = mapMultiFetchError(outcome);
        logMessage("[Local Bridge] Xóa cache lỗi: " + errMsg);
        return Response.error(errMsg);
    }

    var res = outcome.res;
    var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
    if (!data || data.ok !== true) {
        return Response.error("Phản hồi DELETE /cache không hợp lệ.");
    }

    var msg = "[" + outcome.endpoint.label + "] Đã xóa " + (data.deleted || 0) + " bản ghi cache cho sách '" + (book.title || book.id) + "'.";
    logMessage("[Local Bridge] " + msg);
    return Response.success(msg);
}
