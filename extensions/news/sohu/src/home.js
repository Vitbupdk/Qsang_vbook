load("config.js");

function execute() {
    return Response.success([
        { title: "搜狐首页", input: BASE_URL + "/", script: "gen.js" },
        { title: "新闻", input: "https://news.sohu.com/", script: "gen.js" },
        { title: "科技", input: "https://it.sohu.com/", script: "gen.js" },
        { title: "财经", input: "https://business.sohu.com/", script: "gen.js" },
        { title: "体育", input: "https://sports.sohu.com/", script: "gen.js" },
        { title: "娱乐", input: "娱乐", script: "search.js" }
    ]);
}
