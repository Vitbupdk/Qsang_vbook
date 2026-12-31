function execute() {
    return Response.success([{
        key: "kind", title: "搜索类型", mode: "single", default: "all",
        options: [
            { title: "综合", value: "all" },
            { title: "视频", value: "video" },
            { title: "用户", value: "bili_user" },
            { title: "直播", value: "live" },
            { title: "番剧", value: "media_bangumi" },
            { title: "影视", value: "media_ft" }
        ]
    }]);
}
