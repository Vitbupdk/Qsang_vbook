load("config.js");

// url = a full ranked-list API url from home.js/explore.js. Paginates it.
function execute(url, page) {
    page = page || "0";
    return fetchMangaList(url, page);
}
