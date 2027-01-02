load('core_cfg.js');
load('core_env.js');
load('core_lang.js');
load('core_memory.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở action này từ bên trong một quyển truyện.");
    var conflicts = CoreMemory.readConflicts(book.id);
    var fallbacks = CoreEnv.readFallbacks(book.id);

    CoreEnv.log("=== XUNG ĐỘT TỪ ĐIỂN (" + conflicts.length + ") ===");
    for (var i = 0; i < conflicts.length; i++) {
        var c = conflicts[i];
        CoreEnv.log(c.src + " | thắng: " + c.winner + " | thua: " + c.loser);
    }
    CoreEnv.log("=== CHƯƠNG DÙNG ĐẬU DỰ PHÒNG (" + fallbacks.length + ") ===");
    for (var j = 0; j < fallbacks.length; j++) {
        var f = fallbacks[j];
        CoreEnv.log("[" + f.engine + "] lý do: " + f.reason + " | mẫu: " + f.sample);
    }
    return Response.success("Truyện '" + (book.title || book.id) + "': " + conflicts.length + " xung đột từ điển, " + fallbacks.length + " lượt Đậu dự phòng (xem chi tiết ở log).");
}
