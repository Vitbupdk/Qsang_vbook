load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');
load('drv_dau.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở trang này từ một truyện đang đọc.");
    var table = DrvDau.buildNameTable(book.id, true);
    var g = DrvDau.sendNameTable(table);
    if (!g) return Response.error(DrvDau.OFFLINE_MSG);
    var m = CoreCfg.resolveModel(CoreCfg.readSelectedModel());
    var j = DrvDau.post("/loc", { bookId: book.id, moHinh: m.engine === "dau" ? m.profile : "" }, 60000);
    if (!j || !j.ok) return Response.error(j ? j.error : DrvDau.OFFLINE_MSG);
    var bo = j.bo || {};
    CoreMemory.saveDauBlacklist(book.id, table.dau, bo);
    var n = Object.keys(bo).length;
    var groups = {};
    var ks = Object.keys(bo);
    for (var i = 0; i < ks.length; i++) {
        var reason = String(bo[ks[i]] || "");
        var grp = reason.indexOf("dính") >= 0 ? "Dính chữ thừa" : (reason === "từ thường" ? "Từ thường" : "Mẩu câu");
        if (!groups[grp]) groups[grp] = [];
        groups[grp].push(ks[i] + " (" + (table.name[ks[i]] || "?") + ")");
    }
    var gks = Object.keys(groups);
    for (var r = 0; r < gks.length; r++) {
        CoreEnv.log("— " + gks[r] + ": " + groups[gks[r]].length);
        for (var c = 0; c < groups[gks[r]].length; c += 6) {
            CoreEnv.log(groups[gks[r]].slice(c, c + 6).join(", "));
        }
    }
    return Response.success("Dùng " + j.dung + " name, bỏ " + n + " (đã lưu blacklist cho cả prompt Bridge/Muse/Meta).");
}
