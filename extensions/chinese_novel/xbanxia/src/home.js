function execute() {
    var names = ["耽美同人", "男頻熱文", "現代情感", "古裝迷情", "穿越重生", "其他言情", "臺灣言情", "網游科幻", "恐怖推理", "仙俠言情", "玄幻言情", "BG同人"];
    return Response.success(names.map(function (name, index) {
        return { title: name, input: "/list/" + (index + 1) + "_1.html", script: "gen.js" };
    }));
}
