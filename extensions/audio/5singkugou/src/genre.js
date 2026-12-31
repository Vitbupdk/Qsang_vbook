function execute() {
    var languages = ["华语", "欧美", "日语", "韩语", "俄语", "法语", "德语", "粤语", "方言", "闽南语", "西班牙语", "其它"];
    var items = [];
    for (var i = 0; i < languages.length; i++) {
        items.push({
            title: languages[i],
            input: "/yc/list?t=1&s=&l=" + encodeURIComponent(languages[i]),
            script: "search.js"
        });
    }
    return Response.success(items);
}
