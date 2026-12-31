load('shared.js');
function execute(url) {
    try { return Response.success([{ name: "Xem video", url: dyUrl(url), lock: false, pay: false }]); }
    catch (e) { return Response.error(String(e)); }
}
x