load('core_cfg.js');
load('core_env.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    var out = DrvBridge.request("/books/" + encodeURIComponent(book.id) + "/profile", { method: "GET", timeout: 15000 });
    if (!out || !out.ok) return Response.error(DrvBridge.classifyError(out).message);
    var data = CoreEnv.safeJsonParse(out.res.text());
    if (!data || !data.ok) return Response.error("Phản hồi /profile không hợp lệ.");
    if (!data.profile) return Response.success("Truyện chưa có hồ sơ trên Bridge (Glossary: " + (data.glossary_count || 0) + ").");
    var p = data.profile;
    if (p.summary) CoreEnv.log("Tóm tắt: " + p.summary);
    if (p.book_prompt) CoreEnv.log("Prompt:\n" + p.book_prompt);
    return Response.success("Hồ sơ '" + (p.title || book.title || book.id) + "': " + (data.glossary_count || 0) + " từ Glossary | style=" + (p.suggested_style || "n/a"));
}
