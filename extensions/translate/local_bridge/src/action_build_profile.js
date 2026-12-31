load('helper.js');

function execute() {
    var book = safeGetBookInfo();
    if (!book || !book.id) {
        return Response.error("Không xác định được sách hiện tại. Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    }

    var profileModel = String(readCfg("profile_builder_model", DEFAULT_PROFILE_MODEL)).trim() || DEFAULT_PROFILE_MODEL;
    var scanChapters = readInt("profile_scan_chapters", 5, 1, 15);
    var syncQtNames = readBool("profile_sync_qt_names", true);

    logMessage("[Profiler] Chế độ Bridge: " + getBridgeMode());
    logMessage("[Profiler] Sách: " + (book.title || book.id) + (book.author ? " - " + book.author : ""));
    logMessage("[Profiler] Model lập hồ sơ: " + profileModel + " | Quét tối đa " + scanChapters + " chương mẫu");

    var tocTitles = collectTocTitles(40);
    var samples = collectSampleChapters(scanChapters, 18000);
    logMessage("[Profiler] Đọc được " + tocTitles.length + " tiêu đề mục lục và " + samples.length + " chương lưu cục bộ.");

    if (samples.length === 0) {
        logMessage("[Profiler] Chưa có chương nào lưu cục bộ — sẽ phân tích từ tên truyện, văn án và mục lục. Mẹo: tải hoặc lướt 2-5 chương đầu rồi chạy lại để bổ sung Glossary sâu hơn.");
    }

    if (!book.title && !book.description && tocTitles.length === 0 && samples.length === 0) {
        return Response.error("Không có dữ liệu nào của truyện (tên, văn án, mục lục, chương) để phân tích.");
    }

    logMessage("[Profiler] Đang gửi lên Bridge phân tích (có thể mất 30-120 giây với model cao)...");
    var outcome = fetchBridge("/books/" + encodeURIComponent(book.id) + "/analyze", {
        method: "POST",
        probePrimaryBeforeHeavy: true,
        body: JSON.stringify({
            model: profileModel,
            mode: "merge",
            title: book.title,
            author: book.author,
            description: book.description,
            toc_titles: tocTitles,
            sample_chapters: samples
        }),
        timeout: 240000
    });

    if (!outcome || !outcome.ok) {
        var errMsg = mapMultiFetchError(outcome);
        logMessage("[Profiler] Lỗi: " + errMsg);
        return Response.error(errMsg);
    }

    logMessage("[Profiler] Đang dùng: " + outcome.endpoint.label + " (" + outcome.endpoint.url + ")");
    var res = outcome.res;
    var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
    if (!data || data.ok !== true || !data.profile) {
        return Response.error("Phản hồi POST /books/{id}/analyze không hợp lệ.");
    }

    var profile = data.profile;
    var glossaryItems = Array.isArray(data.glossary_items) ? data.glossary_items : [];

    var savedLocalGloss = saveGlossaryToLocalDb(book.id, glossaryItems);
    saveBookProfileToLocalDb(book.id, profile);

    var qtAdded = 0;
    if (syncQtNames && glossaryItems.length > 0) {
        qtAdded = syncQtNamesToBook(glossaryItems);
    }

    logMessage("[Profiler] Hoàn tất trong " + (data.elapsed_ms || 0) + " ms.");
    if (profile.suggested_style) {
        logMessage("[Profiler] Văn phong gợi ý: " + profile.suggested_style);
    }
    if (profile.summary) {
        logMessage("[Profiler] Tóm tắt: " + profile.summary);
    }
    logMessage("[Profiler] Glossary: +" + (data.glossary_added || 0) + " mục mới (tổng trên Bridge: " + (data.glossary_total || 0) + ", lưu localDatabase: " + savedLocalGloss + (qtAdded > 0 ? ", nạp QT Names: " + qtAdded : "") + ").");
    if (profile.book_prompt) {
        logMessage("[Profiler] Prompt riêng:\n" + profile.book_prompt);
    }

    var summaryMsg = "Đã lập xong hồ sơ '" + (book.title || book.id) + "' qua " +
        outcome.endpoint.label + " (" + samples.length + " chương mẫu): +" + (data.glossary_added || 0) +
        " từ Glossary (tổng " + (data.glossary_total || 0) + ")" +
        (profile.suggested_style ? ", gợi ý style: " + profile.suggested_style : "") +
        ". Giờ có thể chọn model Flash/Lite để đọc mượt các chương sau!";
    return Response.success(summaryMsg);
}
