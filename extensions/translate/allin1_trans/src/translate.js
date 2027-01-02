load('core_cfg.js');
load('core_env.js');
load('core_styles.js');
load('core_lang.js');
load('core_prompts.js');
load('core_memory.js');
load('drv_bridge.js');
load('drv_dau.js');
load('drv_llm.js');
load('drv_muse.js');
load('drv_meta.js');
load('drv_baidu.js');
load('core_pipeline.js');

function execute(text, from, to, source, model, style) {
    try {
        return CorePipeline.execute(text, from, to, source, model, style);
    } catch (e) {
        if (CoreEnv.isOutOfMemoryError(e)) {
            return Response.error("vBook thiếu bộ nhớ khi dịch chương này. Hãy giảm prefetch hoặc mở lại chương.");
        }
        return Response.error(String(e && e.message ? e.message : e));
    }
}
