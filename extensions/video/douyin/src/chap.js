load('shared.js');
function execute(url) {
    try {
        var item = dyReadItem(url);
        var variants = dyVariants(item.video);
        if (!variants.length) return Response.error("Video không có nguồn MP4 tương thích.");
        return Response.success(variants.map(function (v) {
            return { title: dyTrackLabel(v), data: JSON.stringify({ url: dyUrl(url), resolution: v.resolution }) };
        }));
    } catch (e) { return Response.error(String(e)); }
}
