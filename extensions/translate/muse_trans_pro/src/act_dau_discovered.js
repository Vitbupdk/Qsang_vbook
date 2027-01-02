load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở trang này từ một truyện đang đọc.");
    var table = DrvDau.buildNameTable(book.id, false);
    if (!DrvDau.sendNameTable(table)) return Response.error(DrvDau.OFFLINE_MSG);
    var m = CoreCfg.resolveModel(CoreCfg.readSelectedModel());
    var j = DrvDau.post("/ten", { bookId: book.id, moHinh: m.engine === "dau" ? m.profile : "" }, 30000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    if (!j.daDoc) return Response.error("Chưa có chương nào Đậu đọc để dò. Hãy dịch ≥1 chương bằng Đậu hoặc bật Shadow sampling.");
    var list = Array.isArray(j.ten) ? j.ten : [];
    for (var i = 0; i < list.length; i++) {
        CoreEnv.log(list[i].han + " = " + list[i].viet + " (" + list[i].lan + " lần)");
    }
    if (Array.isArray(j.bo) && j.bo.length > 0) {
        CoreEnv.log("— Đã loại vì là từ thường: " + j.bo.join(", "));
    }
    return Response.success(list.length ? ("Tìm thấy " + list.length + " tên tự dò. Dùng 'Cách ly tên tự dò (T4)' để nạp an toàn.") : "Không có tên nào ngoài name hiện có.");
}
