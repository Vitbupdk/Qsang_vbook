load("config.js");

function execute(url) {
    var watchUrl = normalizeUrl(url).replace("/chi-tiet-phim/", "/xem-phim/");
    return Response.success([
        {
            title: "Tu Tiên Hội",
            data: watchUrl
        }
    ]);
}
