load('helper.js');

function execute() {
    var book = safeGetBookInfo();
    if (!book || !book.id) {
        return Response.error("Không xác định được sách hiện tại (chỉ chạy trong ngữ cảnh sách).");
    }

    clearBookGlossaryCache(book.id);
    var items = collectAllBookGlossary(5000, true);
    var localProfile = readBookProfileFromLocalDb(book.id);
    var syncedParts = [];
    var usedLabel = "";

    if (items.length > 0) {
        var outcome = fetchBridge("/glossary/" + encodeURIComponent(book.id), {
            method: "PUT",
            body: JSON.stringify({
                mode: "merge",
                items: items
            }),
            timeout: 15000
        });

        if (!outcome || !outcome.ok) {
            var errMsg = mapMultiFetchError(outcome);
            logMessage("[Local Bridge] Đồng bộ từ điển lỗi: " + errMsg);
            return Response.error(errMsg);
        }

        usedLabel = outcome.endpoint.label;
        var res = outcome.res;
        var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
        if (!data || data.ok !== true) {
            return Response.error("Phản hồi PUT /glossary không hợp lệ.");
        }
        syncedParts.push("đồng bộ " + (data.upserted || 0) + " mục từ điển (tổng trên Bridge: " + (data.total || 0) + ")");
    }

    if (localProfile && (localProfile.book_prompt || localProfile.suggested_style || localProfile.summary)) {
        var pBody = {
            title: book.title || "",
            author: book.author || ""
        };
        if (localProfile.book_prompt) {
            pBody.book_prompt = localProfile.book_prompt;
        }
        if (localProfile.suggested_style) {
            pBody.suggested_style = localProfile.suggested_style;
        }
        if (localProfile.summary) {
            pBody.summary = localProfile.summary;
        }

        var pOutcome = fetchBridge("/books/" + encodeURIComponent(book.id) + "/profile", {
            method: "PUT",
            body: JSON.stringify(pBody),
            timeout: 15000
        });
        if (!pOutcome || !pOutcome.ok) {
            var pErr = mapMultiFetchError(pOutcome);
            logMessage("[Local Bridge] Đồng bộ hồ sơ lỗi: " + pErr);
            return Response.error(pErr);
        }
        usedLabel = pOutcome.endpoint.label;
        syncedParts.push("cập nhật Prompt riêng của truyện lên Bridge");
    }

    if (syncedParts.length === 0) {
        var emptyMsg = "Không tìm thấy mục từ điển hay Prompt riêng nào trong sách để đồng bộ.";
        logMessage("[Local Bridge] " + emptyMsg);
        return Response.success(emptyMsg);
    }

    var msg = "[" + usedLabel + "] Sách '" + (book.title || book.id) + "': đã " + syncedParts.join(" và ") + ".";
    logMessage("[Local Bridge] " + msg);
    return Response.success(msg);
}
