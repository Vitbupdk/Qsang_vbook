load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    var m = CoreCfg.resolveModel(CoreCfg.readSelectedModel());
    var moHinh = m.engine === "dau" ? m.profile : "";
    var j = DrvDau.post("/xem", {
        mucDem: (function () {
            var r = CoreCfg.cfg("dau_cache_mb", "30 MB");
            var n = parseInt(r, 10);
            return n > 0 ? n : (r.indexOf("Không") === 0 ? 0 : -1);
        })(),
        bookId: book ? book.id : "",
        tenSach: book ? book.title : "",
        moHinh: moHinh
    }, 5000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    if (book && book.id && j.moHinh) {
        var gm = String(j.moHinh).toLowerCase();
        if (gm.indexOf("hachimi") >= 0 || gm === "co") CoreEnv.privSet("mtp_dau_genre:" + book.id, "co");
        else if (gm.indexOf("moxhi") >= 0 || gm === "nay") CoreEnv.privSet("mtp_dau_genre:" + book.id, "nay");
    }
    if (Array.isArray(j.truyen)) {
        for (var i = 0; i < j.truyen.length; i++) {
            CoreEnv.log(j.truyen[i].ten + ": " + DrvDau.formatBytesMb(j.truyen[i].co));
        }
    }
    return Response.success("Đậu đang chạy bản " + (j.ban || "?") + (j.moHinh ? ". Truyện này dùng " + j.moHinh : "") +
        ". Đệm " + DrvDau.formatBytesMb(j.dem) + ", " + (j.toiDa ? ("giữ dưới " + DrvDau.formatBytesMb(j.toiDa)) : "không giới hạn") +
        (book && j.truyenNay ? (". Truyện này: " + DrvDau.formatBytesMb(j.truyenNay)) : "") + ".");
}
