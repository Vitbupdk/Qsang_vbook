load('config.js');

function execute(query, page) {
    query = String(query || "");
    page = String(page || "1");
    if (page !== "1") return Response.success([], "");

    var response = fetch(BASE_URL + "/podcast");
    if (!response.ok) return Response.error("HTTP " + response.status);
    var keyword = query.indexOf("/") === 0 || query.indexOf("http") === 0 ? "" : query;
    return Response.success(podcastItems(response.html(), keyword), "");
}
