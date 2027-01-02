load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở trang này từ truyện cần dọn.");
    var j = DrvDau.post("/xoa-truyen", { bookId: book.id }, 10000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    return Response.success("Đã dọn " + DrvDau.formatBytesMb(j.truoc) + " của truyện này. Cả bộ nhớ đệm còn " + DrvDau.formatBytesMb(j.sau) + ".");
}
