load('core_cfg.js');
load('core_env.js');
load('drv_muse.js');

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
    return Response.success("Đã xóa side chat cũ trên Muse và đặt lại bộ đếm Pha 1 cho truyện '" + ((book && book.title) || bId) + "'. Bộ nhớ dịch không bị xóa.");
}
