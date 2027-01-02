load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function isAllWordsCapitalized(viet) {
    var words = String(viet || "").trim().split(/\s+/);
    if (words.length === 0) return false;
    for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (!w) continue;
        var f = w.charAt(0);
        if (f === f.toLowerCase() && f !== f.toUpperCase()) return false;
    }
    return true;
}

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở trang này từ một truyện đang đọc.");
    var table = DrvDau.buildNameTable(book.id, false);
    if (!DrvDau.sendNameTable(table)) return Response.error(DrvDau.OFFLINE_MSG);
    var m = CoreCfg.resolveModel(CoreCfg.readSelectedModel());
    var j = DrvDau.post("/ten", { bookId: book.id, moHinh: m.engine === "dau" ? m.profile : "" }, 30000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    if (!j.daDoc) return Response.error("Chưa có chương nào Đậu đọc để dò.");

    var bl = CoreMemory.readDauBlacklist(book.id);
    var list = Array.isArray(j.ten) ? j.ten : [];
    var toSave = {};
    var skipped = 0;
    var accepted = 0;
    for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var han = String(it && it.han || "").trim();
        var viet = String(it && it.viet || "").trim();
        var lan = Number(it && it.lan || 0);
        // Quarantine gates: lan>=3, 2-4 chars, not blacklisted, capitalized Viet, not poisoned.
        if (lan < 3 || han.length < 2 || han.length > 4 || bl[han] ||
            !isAllWordsCapitalized(viet) || CoreMemory.isPoisoned(han, viet, false)) {
            skipped++;
            continue;
        }
        var vp = CoreEnv.tryQtTranslate(han, "vp", { first_capitalize: false });
        if (vp && vp === vp.toLowerCase() && vp !== viet.toLowerCase()) {
            // Looks like a normal dictionary word, skip.
            skipped++;
            continue;
        }
        toSave[han] = JSON.stringify({ target: viet, kind: "person", origin: "dau_ten", note: "lan=" + lan, updatedAt: Date.now() });
        accepted++;
    }
    var saved = accepted > 0 ? CoreEnv.dbUpsertMap(book.id, CoreMemory.TABLE_CAND, toSave) : 0;
    CoreMemory.invalidate(book.id);
    return Response.success("Đã đưa " + saved + " tên đạt cổng vào vùng cách ly T4 (mtp_candidates), loại " + skipped + " mục chưa đủ tin cậy. KHÔNG ghi đè nghia.");
}
