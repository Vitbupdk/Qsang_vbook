load('core_cfg.js');
load('core_env.js');
load('core_styles.js');
load('core_lang.js');
load('core_prompts.js');
load('core_memory.js');
load('drv_dau.js');
load('drv_llm.js');
load('drv_muse.js');
load('drv_meta.js');

function execute() {
    var book = CoreEnv.getBookInfo();
    if (!book || !book.id) return Response.error("Hãy mở action này từ bên trong một quyển truyện.");
    var m = CoreCfg.resolveModel(CoreCfg.readSelectedModel());
    var drv = m.engine === "meta" ? DrvMeta : DrvMuse;
    if (m.engine !== "muse" && m.engine !== "meta") {
        // Respect cfg_view if opened while view=meta/muse
        var grp = CoreCfg.activeGroup();
        drv = grp === "meta" ? DrvMeta : DrvMuse;
    }
    var limit = CoreCfg.cfgInt("llm_analysis_chapters", 5, 1, 30);
    var res = DrvLlm.analyzeBook(drv, book, limit);
    if (!res.ok) return Response.error(res.error);
    return Response.success("[" + drv.name + "] Đã phân tích " + res.chapters + " chương (" + res.blocks + " phần), cập nhật " +
        res.updated + " mục bộ nhớ" + (res.qtAdded ? (", đồng bộ QT Names: " + res.qtAdded) : "") + ".");
}
