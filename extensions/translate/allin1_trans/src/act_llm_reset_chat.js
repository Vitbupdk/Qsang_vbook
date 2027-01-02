load('core_cfg.js');
load('core_env.js');
load('drv_muse.js');
load('drv_meta.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    var bId = (book && book.id) ? book.id : "global";
    var to = "vi";
    try {
        if (typeof localConfig !== "undefined" && localConfig && typeof localConfig.getItem === "function") {
            var t = localConfig.getItem("translate_to_language", "vi");
            if (t) to = String(t);
        }
    } catch (e) {}
    DrvMuse.resetChat(bId, to);
    DrvMeta.resetChat(bId, to);
    return Response.success("Đã đặt lại phiên chat riêng (Muse & Meta AI) cho truyện '" + ((book && book.title) || bId) + "'. Bộ nhớ dịch không bị xóa.");
}
