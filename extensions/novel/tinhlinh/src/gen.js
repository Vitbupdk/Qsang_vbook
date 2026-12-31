load("config.js");
function execute(url, page) {
    var res = fetch(withPage(url, page));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html();
    return Response.success(parseBooks(doc), nextPage(doc, page));
}
