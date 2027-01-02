load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');

function execute() {
    var raw = String(CoreCfg.cfg("import_memory_json", "")).trim();
    if (!raw) {
        return Response.error("Ô 'Import JSON bộ nhớ/nghĩa' đang trống. Hãy dán JSON rồi chạy lại action này.\n" +
            "Định dạng hỗ trợ:\n" +
            "1) {\"韩立\":\"Hàn Lập\"} → nạp vào bảng 'nghia'\n" +
            "2) [{\"key\":\"韩立\",\"value\":\"...\"}] → nạp vào 'translation_memory' (cần mở trong truyện)\n" +
            "3) {\"table\":\"bridge_glossary|translation_memory|nghia\",\"scope\":\"\",\"items\":{...}}");
    }
    var data = CoreEnv.safeJsonParse(raw);
    if (!data) return Response.error("JSON không hợp lệ.");
    var book = CoreEnv.getBookInfo();
    var bookId = book && book.id ? String(book.id) : "";
    var targetTable = "";
    var scope = bookId;
    var map = {};

    if (Array.isArray(data)) {
        if (!bookId) return Response.error("Mảng [{key,value}] cần mở từ bên trong một quyển truyện.");
        targetTable = CoreMemory.TABLE_MEM;
        for (var i = 0; i < data.length; i++) {
            var it = data[i];
            if (!it) continue;
            var k = String(it.key || it.src || "").trim();
            var v = it.value !== undefined ? (typeof it.value === "string" ? it.value : JSON.stringify(it.value)) : String(it.dst || "");
            if (k && v) map[k] = v;
        }
    } else if (typeof data === "object") {
        if (data.table && data.items) {
            targetTable = String(data.table);
            if (data.scope !== undefined) scope = String(data.scope);
            if (Array.isArray(data.items)) {
                for (var j = 0; j < data.items.length; j++) {
                    var a = data.items[j];
                    if (a && (a.key || a.src)) map[String(a.key || a.src).trim()] = a.value !== undefined ? (typeof a.value === "string" ? a.value : JSON.stringify(a.value)) : String(a.dst || "");
                }
            } else {
                map = data.items;
            }
        } else {
            targetTable = CoreMemory.TABLE_NGHIA;
            map = data;
        }
    }

    var saved = CoreEnv.dbUpsertMap(scope, targetTable, map);
    if (bookId) CoreMemory.invalidate(bookId);
    try {
        if (typeof localConfig !== "undefined" && localConfig && typeof localConfig.setItem === "function") {
            localConfig.setItem("import_memory_json", "");
        }
    } catch (e) {}
    return Response.success("Đã import " + saved + " mục vào bảng '" + targetTable + "' (scope='" + (scope || "global") + "'). Đã dọn ô nhập.");
}
