load('config.js');

function execute() {
    var response = fetch(BASE_URL + "/podcast");
    if (!response.ok) return Response.error("HTTP " + response.status);
    var items = podcastItems(response.html(), "");
    return Response.success([
        {
            id: "latest",
            title: "Podcast mới nhất",
            subtitle: "MachuTeam Media",
            type: "grid",
            items: items,
            more: { type: "list", script: "search.js", input: "/podcast" }
        }
    ]);
}
