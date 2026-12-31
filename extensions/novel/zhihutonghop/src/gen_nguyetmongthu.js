load("nguyetmong.js");
function execute(input, page) {
    var url = input.indexOf("http") === 0 ? input : "https://nguyetmongthu.com" + input;
    url = url.replace(/\/$/, "");
    url += (url.indexOf("?") < 0 ? "?" : "&") + "page=" + (page || "1");
    var response = fetch(url);
    if (!response.ok) return Response.error("HTTP " + response.status);
    var props = nguyetMongProps(response.html());
    if (!props || !props.novels) return Response.error("Không đọc được danh sách Nguyệt Mộng Thư");
    var novels = props.novels;
    return Response.success(nguyetMongItems(novels.data || []), novels.links && novels.links.next ? String(parseInt(page || "1", 10) + 1) : "");
}
