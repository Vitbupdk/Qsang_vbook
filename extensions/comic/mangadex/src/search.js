load("config.js");

function execute(key, page) {
    key = key || "";
    page = page || "0";
    let url = API_URL + "/manga?title=" + encodeURIComponent(key) +
        "&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica" +
        "&includes[]=cover_art&order[relevance]=desc";
    return fetchMangaList(url, page);
}
