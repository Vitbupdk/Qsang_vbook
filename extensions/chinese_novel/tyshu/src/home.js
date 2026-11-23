// home.js — Tab tinh (khong fetch, theo quy tac 9).
// Tab tro ve gen.js voi input la URL trang the loai cua site (kiem chung
// 2026-11-23: /ys/, /wuxia/, /yq/, /xuanhuan/ deu tra 200, danh sach
// 1 trang khong phan trang).
load('config.js');
function execute() {
    return Response.success([
        { title: "影视原著", input: BASE_URL + "/ys/", script: "gen.js" },
        { title: "武侠小说", input: BASE_URL + "/wuxia/", script: "gen.js" },
        { title: "言情小说", input: BASE_URL + "/yq/", script: "gen.js" },
        { title: "网络小说", input: BASE_URL + "/xuanhuan/", script: "gen.js" }
    ]);
}
