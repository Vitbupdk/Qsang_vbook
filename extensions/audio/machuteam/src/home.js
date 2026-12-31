function execute() {
    return Response.success([
        { title: "Mới nhất", input: "/podcast", script: "search.js" },
        { title: "Kỳ án", input: "Kỳ Án", script: "search.js" },
        { title: "Truyện ma", input: "truyện ma", script: "search.js" },
        { title: "Linh dị", input: "linh dị", script: "search.js" },
        { title: "Trinh thám", input: "trinh thám", script: "search.js" },
        { title: "Audio phim", input: "audio phim", script: "search.js" }
    ]);
}
