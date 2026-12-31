load('config.js');
load('browse.js');
function execute(input, page) {
    try { var data = browseList(input, page); return Response.success(data.items, data.next); }
    catch (e) { return Response.error(String(e.message || e)); }
}
