// home.js — cac tab xep hang va moi cap nhat cua alicesw (tinh, khong fetch).
// Moi tab tro ve gen1.js.
function execute() {
    return Response.success([
        { title: "热度榜", input: "/rankings?tab=18&period=week", script: "gen1.js" },
        { title: "新书榜", input: "/rankings?tab=19&period=week", script: "gen1.js" },
        { title: "飙升榜", input: "/rankings?tab=20&period=week", script: "gen1.js" },
        { title: "收藏榜", input: "/rankings?tab=21&period=total", script: "gen1.js" },
        { title: "字数榜", input: "/rankings?tab=22", script: "gen1.js" },
        { title: "最新更新", input: "/api/v1/search?sort=latest", script: "gen1.js" }
    ]);
}
