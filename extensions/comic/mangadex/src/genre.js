load("config.js");

function execute() {
    let response = apiGet(API_URL + "/manga/tag");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let data = response.json();

    let genres = [];
    let list = data.data || [];
    for (let i = 0; i < list.length; i++) {
        genres.push({
            title: getDisplayLanguageData(list[i].attributes.name),
            input: list[i].id,
            script: "gen.js"
        });
    }
    return Response.success(genres);
}
