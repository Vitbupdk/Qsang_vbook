function execute() {
    return Response.success([
        { title: "最新原创", input: "/yc/list?t=-1&l=&s=", script: "search.js" },
        { title: "推荐原创", input: "/yc/list?t=1&l=&s=", script: "search.js" },
        { title: "最新翻唱", input: "/fc/list?t=-1&l=&s=", script: "search.js" },
        { title: "推荐翻唱", input: "/fc/list?t=1&l=&s=", script: "search.js" }
    ]);
}
