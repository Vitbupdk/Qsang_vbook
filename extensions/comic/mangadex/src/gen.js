load("config.js");

// url = a tag id (from detail.js genres). Lists manga carrying that tag.
function execute(url, page) {
    page = page || "0";
    let listUrl = API_URL + "/manga?includes[]=cover_art&includedTags[]=" + url + "&order[followedCount]=desc";
    return fetchMangaList(listUrl, page);
}
