load('config.js');
load('browse.js');
function execute() {
    try { return Response.success(browseTabs()); }
    catch (e) { return Response.error(String(e.message || e)); }
}
