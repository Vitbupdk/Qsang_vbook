load('config.js');
load('browse.js');
function execute() {
    try { return Response.success(browseGenres()); }
    catch (e) { return Response.error(String(e.message || e)); }
}
