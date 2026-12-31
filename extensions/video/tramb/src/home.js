function execute() {
    return Response.success([
        { title: "使用说明", input: "bilibili_guide", script: "search.js" },
        { title: "热门视频", input: "popular", script: "browse.js" },
        { title: "直播", input: "live", script: "live.js", type: "explore" },
        { title: "全站排行", input: "rank:0", script: "browse.js" },
        { title: "入站必刷", input: "precious", script: "browse.js" },
        { title: "番剧", input: "series:1", script: "browse.js" },
        { title: "电视剧", input: "series:5", script: "browse.js" },
        { title: "最多播放", input: "index:order=2", script: "search.js" },
        { title: "最近更新", input: "index:order=0", script: "search.js" },
        { title: "最新上映", input: "index:order=6", script: "search.js" },
        { title: "最高评分", input: "index:order=4", script: "search.js" }
    ]);
}
