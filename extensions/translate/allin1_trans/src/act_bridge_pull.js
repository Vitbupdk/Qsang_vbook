load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) {
        return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    }
    var gOut = DrvBridge.request("/glossary/" + encodeURIComponent(book.id), { method: "GET", timeout: 15000 });
    var glossSaved = 0;
    if (gOut && gOut.ok && gOut.res) {
        var gd = CoreEnv.safeJsonParse(gOut.res.text());
        if (gd && gd.ok && Array.isArray(gd.items)) {
            glossSaved = CoreMemory.saveBridgeGlossary(book.id, gd.items);
        }
    }
    var pOut = DrvBridge.request("/books/" + encodeURIComponent(book.id) + "/profile", { method: "GET", timeout: 15000 });
    var profSaved = false;
    if (pOut && pOut.ok && pOut.res) {
        var pd = CoreEnv.safeJsonParse(pOut.res.text());
        if (pd && pd.ok && pd.profile) {
            profSaved = CoreMemory.saveBookProfile(book.id, pd.profile);
        }
    }
    if (!gOut.ok && !pOut.ok) {
        return Response.error(DrvBridge.classifyError(gOut).message);
    }
    CoreMemory.invalidate(book.id);
    return Response.success("Đã kéo từ Bridge về '" + (book.title || book.id) + "': " + glossSaved + " mục Glossary" + (profSaved ? " + Hồ sơ/Prompt truyện." : "."));
}
