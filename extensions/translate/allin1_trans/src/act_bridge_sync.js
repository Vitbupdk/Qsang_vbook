load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    CoreMemory.invalidate(book.id);
    var idx = CoreMemory.loadBus(book.id, true, false);
    var items = [];
    for (var i = 0; i < idx.keys.length && items.length < 5000; i++) {
        var e = idx.map[idx.keys[i]];
        if (e && e.tier <= 2) {
            var code = (e.gender && e.gender !== "unknown") ? (e.gender === "male" ? "nam" : (e.gender === "female" ? "nu" : e.gender)) : "";
            items.push({ src: e.src, dst: e.dst, kind: e.kind, note: code });
        }
    }
    var parts = [];
    if (items.length > 0) {
        var gOut = DrvBridge.request("/glossary/" + encodeURIComponent(book.id), {
            method: "PUT", timeout: 20000, body: JSON.stringify({ mode: "merge", items: items })
        });
        if (!gOut || !gOut.ok) return Response.error(DrvBridge.classifyError(gOut).message);
        var gd = CoreEnv.safeJsonParse(gOut.res.text());
        parts.push("đồng bộ " + ((gd && gd.upserted) || items.length) + " mục (T0-T2)");
    }
    var prof = CoreMemory.readBookProfile(book.id);
    if (prof && (prof.book_prompt || prof.suggested_style || prof.summary)) {
        var pOut = DrvBridge.request("/books/" + encodeURIComponent(book.id) + "/profile", {
            method: "PUT", timeout: 15000,
            body: JSON.stringify({ title: book.title || "", author: book.author || "", book_prompt: prof.book_prompt || "", suggested_style: prof.suggested_style || "", summary: prof.summary || "" })
        });
        if (!pOut || !pOut.ok) return Response.error(DrvBridge.classifyError(pOut).message);
        parts.push("cập nhật Prompt riêng");
    }
    return Response.success(parts.length ? ("Đã " + parts.join(" và ") + " lên Bridge.") : "Không có mục từ điển/prompt nào để đồng bộ.");
}
