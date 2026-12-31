load('helper.js');

function execute() {
    var book = safeGetBookInfo();
    if (!book || !book.id) {
        return Response.error("Không xác định được sách hiện tại. Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    }

    var rollingModel = String(readCfg("rolling_glossary_model", DEFAULT_ROLLING_MODEL)).trim() || DEFAULT_ROLLING_MODEL;
    var scanChapters = readInt("profile_scan_chapters", 5, 1, 15);
    var syncQtNames = readBool("profile_sync_qt_names", true);

    logMessage("[Rolling Glossary] Chế độ Bridge: " + getBridgeMode());
    logMessage("[Rolling Glossary] Sách: " + (book.title || book.id) + " | Vị trí đọc gần nhất: chương " + (book.lastReadChapterIndex >= 0 ? (book.lastReadChapterIndex + 1) : "?"));
    logMessage("[Rolling Glossary] Model: " + rollingModel + " | Quét tối đa " + scanChapters + " chương quanh vị trí đang đọc");

    var samples = collectRollingChapters(scanChapters, 15000);
    if (samples.length === 0) {
        return Response.error("Chưa đọc được chương cục bộ nào quanh vị trí đang đọc. Hãy mở đọc hoặc tải trước vài chương rồi bấm chạy lại.");
    }

    var sampleNames = [];
    for (var i = 0; i < samples.length; i++) {
        sampleNames.push(samples[i].title);
    }
    logMessage("[Rolling Glossary] Đã lấy " + samples.length + " chương: " + sampleNames.join(", "));
    logMessage("[Rolling Glossary] Đang gửi lên Bridge trích xuất tên riêng/thuật ngữ MỚI...");

    var outcome = fetchBridge("/books/" + encodeURIComponent(book.id) + "/analyze", {
        method: "POST",
        probePrimaryBeforeHeavy: true,
        body: JSON.stringify({
            model: rollingModel,
            mode: "rolling_glossary",
            title: book.title,
            author: book.author,
            sample_chapters: samples
        }),
        timeout: 180000
    });

    if (!outcome || !outcome.ok) {
        var errMsg = mapMultiFetchError(outcome);
        logMessage("[Rolling Glossary] Lỗi: " + errMsg);
        return Response.error(errMsg);
    }

    var res = outcome.res;
    var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
    if (!data || data.ok !== true) {
        return Response.error("Phản hồi POST /books/{id}/analyze (rolling_glossary) không hợp lệ.");
    }

    var glossaryItems = Array.isArray(data.glossary_items) ? data.glossary_items : [];
    var savedLocal = saveGlossaryToLocalDb(book.id, glossaryItems);
    if (data.profile && data.mode !== "rolling_glossary") {
        saveBookProfileToLocalDb(book.id, data.profile);
    }
    var qtAdded = 0;
    if (syncQtNames && glossaryItems.length > 0) {
        qtAdded = syncQtNamesToBook(glossaryItems);
    }

    var msg = "[" + outcome.endpoint.label + "] Đã bổ sung +" + (data.glossary_added || 0) +
        " từ Glossary mới (tổng trên Bridge: " + (data.glossary_total || 0) +
        ", lưu máy: " + savedLocal + (qtAdded > 0 ? ", QT Names: " + qtAdded : "") +
        ") trong " + (data.elapsed_ms || 0) + " ms.";
    logMessage("[Rolling Glossary] " + msg);
    if (glossaryItems.length > 0) {
        var preview = [];
        for (var p = 0; p < glossaryItems.length && p < 15; p++) {
            preview.push(glossaryItems[p].src + " => " + glossaryItems[p].dst);
        }
        logMessage("[Rolling Glossary] Mục mới: " + preview.join(" | "));
    }
    return Response.success(msg);
}
