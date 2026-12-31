load("config.js");

function execute() {
    return Response.success([
        { title: "新闻", input: "https://news.sohu.com/", script: "gen.js" },
        { title: "军事", input: "https://mil.sohu.com/", script: "gen.js" },
        { title: "财经", input: "https://business.sohu.com/", script: "gen.js" },
        { title: "体育", input: "https://sports.sohu.com/", script: "gen.js" },
        { title: "汽车", input: "https://auto.sohu.com/", script: "gen.js" },
        { title: "科技", input: "https://it.sohu.com/", script: "gen.js" },
        { title: "教育", input: "https://learning.sohu.com/", script: "gen.js" },
        { title: "娱乐", input: "娱乐", script: "search.js" },
        { title: "时尚", input: "https://fashion.sohu.com/", script: "gen.js" },
        { title: "健康", input: "https://health.sohu.com/", script: "gen.js" },
        { title: "历史", input: "https://history.sohu.com/", script: "gen.js" },
        { title: "文化", input: "https://cul.sohu.com/", script: "gen.js" }
    ]);
}
