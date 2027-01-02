load('core_cfg.js');

function execute() {
    return Response.success(CoreCfg.buildConfigSchema());
}
