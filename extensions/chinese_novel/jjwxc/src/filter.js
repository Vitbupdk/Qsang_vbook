function execute() {
    return Response.success([
        {
            key: "genre", title: "作品分类", mode: "single", default: "全部",
            options: ["全部", "言情", "纯爱", "百合", "无CP", "多元"].map(function (name) {
                return { title: name, value: name };
            })
        },
        {
            key: "field", title: "搜索范围", mode: "single", default: "1",
            options: [
                { title: "书名", value: "1" },
                { title: "作者", value: "2" },
                { title: "主角", value: "4" },
                { title: "配角", value: "5" },
                { title: "其他", value: "6" }
            ]
        }
    ]);
}
