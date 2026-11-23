// genre.js — 15 the loai o menu chinh cua tyshu.cc (kiem chung
// 2026-11-23 tu trang chu). Danh sach tinh de khong ton 1 request —
// the loai cua site on dinh, khong doc live.
load('config.js');

function execute() {
    var data = [];
    for (var i = 0; i < CATEGORIES.length; i++) {
        data.push({
            title: CATEGORIES[i][0],
            input: BASE_URL + "/" + CATEGORIES[i][1] + "/",
            script: "gen.js"
        });
    }
    return Response.success(data);
}
