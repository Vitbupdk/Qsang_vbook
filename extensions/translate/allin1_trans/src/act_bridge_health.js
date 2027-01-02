load('core_cfg.js');
load('core_env.js');
load('drv_bridge.js');

function execute() {
    DrvBridge.clearCooldown();
    var mode = CoreCfg.cfg("bridge_mode", "auto_failover");
    var eps = DrvBridge.getEndpoints();
    var lines = ["Chế độ: " + mode + " | Gần nhất: " + (CoreEnv.privGet(DrvBridge.PRIV_ROLE) || "chưa có")];
    var anyOk = false;
    for (var i = 0; i < eps.length; i++) {
        var ep = eps[i];
        var pr = DrvBridge.probeHealth(ep, 2500);
        if (pr && pr.ok && pr.data) {
            anyOk = true;
            var st = pr.data.stats || {};
            var ln = "[" + ep.label + "] " + ep.url + ": OK (" + pr.elapsedMs + " ms) | default=" + (pr.data.default_profile || "?") +
                " | cache=" + (st.cache_entries || 0) + " | glossary=" + (st.glossary_entries || 0) + " | profiles=" + (st.book_profiles || 0);
            lines.push(ln);
            CoreEnv.log(ln);
        } else {
            var lnErr = "[" + ep.label + "] " + ep.url + ": OFFLINE/HTTP " + (pr ? pr.status : 0);
            lines.push(lnErr);
            CoreEnv.log(lnErr);
        }
    }
    if (anyOk) {
        try { DrvBridge.refreshCaches(); } catch (e) {}
        return Response.success(lines.join("\n"));
    }
    return Response.error(lines.join("\n"));
}
