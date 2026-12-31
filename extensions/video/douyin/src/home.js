function execute() {
    return Response.success([
        { title: "关注", input: "/follow", script: "search.js" },
        { title: "精选", input: "/jingxuan", script: "search.js" },
        { title: "收藏", input: "", script: "saved.js" },
        { title: "喜欢", input: "liked", script: "saved.js" },
        { title: "收藏夹", input: "", script: "folders.js", type: "explore" }
    ]);
}
