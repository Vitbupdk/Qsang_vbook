load('core_cfg.js');
load('core_env.js');
load('drv_bridge.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở màn hình cài đặt này từ bên trong một quyển truyện.");
    CoreEnv.cacheRemove("a1_bus:" + book.id);
    var out = DrvBridge.request("/cache?book_id=" + encodeURIComponent(book.id), { method: "DELETE", timeout: 10000 });
    if (!out || !out.ok) return Response.error(DrvBridge.classifyError(out).message);
    var d = CoreEnv.safeJsonParse(out.res.text());
    return Response.success("Đã xóa " + ((d && d.deleted) || 0) + " bản ghi cache trên Bridge cho '" + (book.title || book.id) + "'.");
}
