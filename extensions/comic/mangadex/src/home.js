load("config.js");

function execute() {
    let base = API_URL + "/manga?includes[]=cover_art&includedTagsMode=AND&excludedTagsMode=OR";
    return Response.success([
        { title: "Mới cập nhật", input: base + "&order[latestUploadedChapter]=desc", script: "news.js" },
        { title: "Đánh giá cao", input: base + "&order[rating]=desc", script: "news.js" },
        { title: "Theo dõi nhiều", input: base + "&order[followedCount]=desc", script: "news.js" }
    ]);
}
