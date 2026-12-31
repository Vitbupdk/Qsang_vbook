function execute() {
    return Response.success([
        { title: "全部", input: "/jingxuan", script: "search.js" },
        { title: "游戏", input: "/jingxuan/game", script: "search.js" },
        { title: "二次元", input: "/jingxuan/acg", script: "search.js" },
        { title: "音乐", input: "/jingxuan/music", script: "search.js" },
        { title: "影视", input: "/jingxuan/film", script: "search.js" },
        { title: "美食", input: "/jingxuan/food", script: "search.js" },
        { title: "知识", input: "/jingxuan/knowledge", script: "search.js" },
        { title: "短剧", input: "/jingxuan/theater", script: "search.js" },
        { title: "生活", input: "/jingxuan/vlog", script: "search.js" },
        { title: "体育", input: "/jingxuan/sports", script: "search.js" },
        { title: "旅行", input: "/jingxuan/travel", script: "search.js" },
        { title: "亲子", input: "/jingxuan/child", script: "search.js" },
        { title: "动物", input: "/jingxuan/animal", script: "search.js" },
        { title: "三农", input: "/jingxuan/agriculture", script: "search.js" },
        { title: "汽车", input: "/jingxuan/car", script: "search.js" },
        { title: "美妆穿搭", input: "/jingxuan/beauty", script: "search.js" }
    ]);
}
