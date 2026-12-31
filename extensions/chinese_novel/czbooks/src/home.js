function execute() {
    return Response.success([
        {title: "日排行", input: "/c/hot/day/{0}", script: "gen.js"},
        {title: "週排行", input: "/c/hot/week/{0}", script: "gen.js"},
        {title: "總排行", input: "/c/hot/total/{0}", script: "gen.js"}
    ]);
}
