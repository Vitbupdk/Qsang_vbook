// home.js — Tab tinh (khong fetch, theo quy tac 9).
// Tab tro ve gen.js voi input la URL danh sach cua site (kiem chung
// 2026-11-22: /moi-cap-nhat, /danh-sach/truyen-hot, /truyen-full deu
// tra 200, 42 the/trang, phan trang ?page=N).
load('config.js');
function execute() {
    return Response.success([
        { title: "Mới Cập Nhật", input: BASE_URL + "/moi-cap-nhat", script: "gen.js" },
        { title: "Truyện Hot", input: BASE_URL + "/danh-sach/truyen-hot", script: "gen.js" },
        { title: "Truyện Full", input: BASE_URL + "/truyen-full", script: "gen.js" }
    ]);
}
