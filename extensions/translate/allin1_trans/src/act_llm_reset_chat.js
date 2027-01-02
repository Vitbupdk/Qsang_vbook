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
    var museRes = DrvMuse.resetChat(bId, to);
    DrvMeta.resetChat(bId, to);
    var label = (book && book.title) || bId;
    var museNote = museRes && museRes.serverDeleted
        ? "đã xóa side chat Muse trên server"
        : (museRes && museRes.reason === "no_session"
            ? "Muse chưa có side chat lưu sẵn"
            : (museRes && museRes.reason === "busy"
                ? "Muse đang bận nên chỉ xóa bộ đếm cục bộ"
                : "đã xóa cục bộ Muse (chưa xóa được trên server do chưa đăng nhập/mất mạng)"));
    return Response.success("Đã đặt lại phiên chat & bộ đếm xoay vòng cho truyện '" + label + "' (" + museNote + "; đã đặt lại Meta AI). Bộ nhớ dịch không bị xóa.");
}
