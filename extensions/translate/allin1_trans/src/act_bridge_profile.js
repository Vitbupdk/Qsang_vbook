load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    var model = CoreCfg.cfg("profile_builder_model", "antigravity-pro");
    var scan = CoreCfg.cfgInt("profile_scan_chapters", 5, 1, 15);
    var syncQt = CoreCfg.cfgBool("profile_sync_qt_names", true);
    var tocTitles = CoreEnv.collectTocTitles(40);
    var samples = CoreEnv.collectChapters("sample", scan, 18000);
    if (!book.title && !book.description && tocTitles.length === 0 && samples.length === 0) {
        return Response.error("Không có dữ liệu truyện để phân tích.");
    }
    CoreEnv.log("[Profiler] Model: " + model + " | " + samples.length + " chương mẫu | " + tocTitles.length + " mục lục");
    var out = DrvBridge.request("/books/" + encodeURIComponent(book.id) + "/analyze", {
        method: "POST",
        probePrimaryBeforeHeavy: true,
        timeout: 240000,
        body: JSON.stringify({
            model: model,
            mode: "merge",
            title: book.title,
            author: book.author,
            description: book.description,
            toc_titles: tocTitles,
            sample_chapters: samples
        })
    });
    if (!out || !out.ok) return Response.error(DrvBridge.classifyError(out).message);
    var data = CoreEnv.safeJsonParse(out.res.text());
    if (!data || !data.ok || !data.profile) return Response.error("Phản hồi /analyze không hợp lệ.");
    var items = Array.isArray(data.glossary_items) ? data.glossary_items : [];
    var saved = CoreMemory.saveBridgeGlossary(book.id, items);
    CoreMemory.saveBookProfile(book.id, data.profile);
    var qtAdded = (syncQt && items.length > 0) ? CoreEnv.syncQtNames(items) : 0;
    CoreMemory.invalidate(book.id);
    return Response.success("Lập hồ sơ xong '" + (book.title || book.id) + "': +" + (data.glossary_added || 0) +
        " từ (tổng " + (data.glossary_total || 0) + ", lưu máy " + saved + (qtAdded ? ", QT " + qtAdded : "") + ").");
}
