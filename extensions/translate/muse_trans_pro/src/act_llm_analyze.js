load('core_cfg.js');
load('core_env.js');
load('core_styles.js');
load('core_lang.js');
load('core_prompts.js');
load('core_memory.js');
load('drv_dau.js');
load('drv_muse.js');
load('drv_llm.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở action này từ bên trong một quyển truyện.");
    var limit = CoreCfg.cfgInt("llm_analysis_chapters", 5, 1, 30);
    var res = DrvLlm.analyzeBook(DrvMuse, book, limit);
    if (!res.ok) return Response.error(res.error);
    return Response.success("[" + DrvMuse.name + "] Đã phân tích " + res.chapters + " chương (" + res.blocks + " phần), cập nhật " +
        res.updated + " mục bộ nhớ" + (res.qtAdded ? (", đồng bộ QT Names: " + res.qtAdded) : "") + ".");
}
