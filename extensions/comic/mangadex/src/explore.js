load("config.js");

function fetchSection(order) {
    let url = API_URL + "/manga?includes[]=cover_art&includedTagsMode=AND&excludedTagsMode=OR&order[" + order + "]=desc&limit=20&offset=0";
    let response = apiGet(url);
    if (!response.ok) return [];
    let data = response.json();
    let items = [];
    let list = data.data || [];
    for (let i = 0; i < list.length; i++) {
        items.push(mangaToItem(list[i]));
    }
    return items;
}

function moreAction(name, order) {
    let input = API_URL + "/manga?includes[]=cover_art&includedTagsMode=AND&excludedTagsMode=OR&order[" + order + "]=desc";
    return { type: "list", name: name, script: "news.js", input: input };
}

function execute() {
    let latest = fetchSection("latestUploadedChapter");
    let rating = fetchSection("rating");
    let follows = fetchSection("followedCount");

    let sections = [];
    if (latest.length) {
        sections.push({ id: "banner", title: "", subtitle: "", type: "banner", items: latest.slice(0, 8) });
        sections.push({ id: "latest", title: "Mới cập nhật", subtitle: "", type: "grid", items: latest, more: moreAction("Mới cập nhật", "latestUploadedChapter") });
    }
    if (rating.length) {
        sections.push({ id: "rating", title: "Đánh giá cao", subtitle: "", type: "grid", items: rating, more: moreAction("Đánh giá cao", "rating") });
    }
    if (follows.length) {
        sections.push({ id: "follows", title: "Theo dõi nhiều", subtitle: "", type: "grid", items: follows, more: moreAction("Theo dõi nhiều", "followedCount") });
    }
    return Response.success(sections);
}
