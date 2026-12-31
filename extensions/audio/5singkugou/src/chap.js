load('config.js');
function execute(url) {
    url = normalizeUrl(url);
    var handle = songHandle(url);
    if (!handle) return Response.error("URL bài hát không hợp lệ");
    return Response.success([{ title: "Mặc định", data: handle }]);
}
