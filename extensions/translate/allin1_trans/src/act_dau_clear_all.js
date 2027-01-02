load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function execute() {
    var j = DrvDau.post("/xoa", { a: 1 }, 10000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    return Response.success("Đã xóa toàn bộ đệm Đậu: " + DrvDau.formatBytesMb(j.truoc) + " còn " + DrvDau.formatBytesMb(j.sau) + ". Nghĩa riêng vẫn giữ nguyên.");
}
