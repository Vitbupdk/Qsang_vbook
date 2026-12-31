load("config.js");

function execute(url) {
    url = normalizeUrl(url);
    let m = /chapter\/([a-f0-9\-]+)/.exec(url);
    if (!m) return Response.error("Không tìm thấy id chương");
    let chapterId = m[1];

    let response = apiGet(API_URL + "/at-home/server/" + chapterId + "?forcePort443=false");
    if (!response.ok) return Response.error("HTTP " + response.status);
    let data = response.json();

    let images = [];
    let pages = data.chapter.data || [];
    for (let i = 0; i < pages.length; i++) {
        images.push(data.baseUrl + "/data/" + data.chapter.hash + "/" + pages[i]);
    }
    return Response.success(images);
}
