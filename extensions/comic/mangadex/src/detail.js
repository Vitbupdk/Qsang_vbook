load("config.js");

function execute(url) {
    url = normalizeUrl(url);
    let m = /title\/([a-f0-9\-]+)/.exec(url);
    if (!m) return Response.error("Không tìm thấy id truyện");
    let bookId = m[1];

    let response = apiGet(API_URL + "/manga/" + bookId + "?includes[]=artist&includes[]=author&includes[]=cover_art");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let data = response.json();
    let attributes = data.data.attributes;
    let rels = data.data.relationships || [];

    let cover = "";
    let author = "";
    for (let i = 0; i < rels.length; i++) {
        if (rels[i].type === "cover_art" && rels[i].attributes && !cover) {
            cover = UPLOADS_URL + "/covers/" + bookId + "/" + rels[i].attributes.fileName + ".512.jpg";
        }
        if (rels[i].type === "author" && rels[i].attributes && !author) {
            author = rels[i].attributes.name;
        }
    }

    let genres = [];
    let tags = attributes.tags || [];
    for (let i = 0; i < tags.length; i++) {
        genres.push({
            title: getDisplayLanguageData(tags[i].attributes.name),
            input: tags[i].id,
            script: "gen.js"
        });
    }

    return Response.success({
        name: getDisplayLanguageData(attributes.title),
        cover: cover,
        author: author,
        description: getDisplayLanguageData(attributes.description),
        type: "comic",
        format: "comic",
        genres: genres,
        ongoing: attributes.status === "ongoing",
        nsfw: attributes.contentRating !== "safe"
    });
}
