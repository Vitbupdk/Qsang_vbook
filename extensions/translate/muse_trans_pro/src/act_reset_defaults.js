load('core_cfg.js');
load('core_env.js');
load('core_prompts.js');

function execute() {
    try {
        CoreEnv.dbClear(CorePrompts.SCOPE, CorePrompts.TABLE);
        var saved = CoreEnv.dbUpsertMap(CorePrompts.SCOPE, CorePrompts.TABLE, CorePrompts.getDefaultsMap());
        var g = CoreCfg.nextGen();
        return Response.success("Đã khôi phục " + saved + " prompt mặc định và đặt generation mới (g" + g + "). URL, token, cookie, mã Đậu, nghia và bộ nhớ truyện được giữ nguyên.");
    } catch (e) {
        return Response.error("Không thể khôi phục mặc định: " + String(e));
    }
}
