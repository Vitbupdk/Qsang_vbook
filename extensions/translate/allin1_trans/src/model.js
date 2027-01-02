load('core_cfg.js');

function execute() {
    var models = [
        { id: "dau:tu", name: "[Đậu Offline] Tự chọn theo truyện", description: "0 đồng, tự nhận cổ trang hay hiện đại.", isNetworkRequired: false },
        { id: "dau:co", name: "[Đậu Offline] Cổ trang / Tiên hiệp (Hachimi2)", description: "Xưng hô ta, ngươi, hắn, nàng.", isNetworkRequired: false },
        { id: "dau:nay", name: "[Đậu Offline] Hiện đại / Đô thị (MoxhiMT)", description: "Xưng hô anh, em, cô ấy tùy câu.", isNetworkRequired: false },
        { id: "muse", name: "[Muse] Muse AI (muse.ai)", description: "Dùng tài khoản đã đăng nhập trong trình duyệt vBook.", isNetworkRequired: true },
        { id: "meta", name: "[Meta] Meta AI (meta.ai)", description: "GraphQL fetch nhanh + WebView fallback.", isNetworkRequired: true }
    ];
    var br = CoreCfg.readCachedBridgeModels();
    for (var i = 0; i < br.length; i++) {
        models.push(br[i]);
    }
    return Response.success(models);
}
