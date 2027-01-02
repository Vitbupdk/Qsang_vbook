load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    var model = CoreCfg.cfg("rolling_glossary_model", "antigravity-flash");
    var scan = CoreCfg.cfgInt("profile_scan_chapters", 5, 1, 15);
    var syncQt = CoreCfg.cfgBool("profile_sync_qt_names", true);
    var samples = CoreEnv.collectChapters("rolling", scan, 15000);
    if (samples.length === 0) return Response.error("Chưa có chương cục bộ nào quanh vị trí đang đọc.");
    var out = DrvBridge.request("/books/" + encodeURIComponent(book.id) + "/analyze", {
        method: "POST",
        probePrimaryBeforeHeavy: true,
        timeout: 180000,
        body: JSON.stringify({ model: model, mode: "rolling_glossary", title: book.title, author: book.author, sample_chapters: samples })
    });
    if (!out || !out.ok) return Response.error(DrvBridge.classifyError(out).message);
    var data = CoreEnv.safeJsonParse(out.res.text());
    if (!data || !data.ok) return Response.error("Phản hồi rolling_glossary không hợp lệ.");
    var items = Array.isArray(data.glossary_items) ? data.glossary_items : [];
    var saved = CoreMemory.saveBridgeGlossary(book.id, items);
    var qtAdded = (syncQt && items.length > 0) ? CoreEnv.syncQtNames(items) : 0;
    CoreMemory.invalidate(book.id);
    return Response.success("Cập nhật cuốn chiếu: +" + (data.glossary_added || 0) + " từ (tổng " + (data.glossary_total || 0) + ", lưu máy " + saved + (qtAdded ? ", QT " + qtAdded : "") + ").");
}
