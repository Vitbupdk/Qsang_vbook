load("config.js");
function execute(key, page) {
    var res = fetch(withPage("/tim-kiem?q=" + encodeURIComponent(key), page));
    if (!res.ok) return Response.error("HTTP " + res.status);
    var doc = res.html();
    return Response.success(parseBooks(doc), nextPage(doc, page));
}
