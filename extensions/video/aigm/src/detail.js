// detail.js — thong tin chi tiet mot phim tren aigm.tv (/play/<id>).
// Nap: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url).replace(/\/+$/, "");
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(url, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được trang phim: " + url);

    var info = parseDetailDoc(doc, url);
    if (!info.name) return Response.error("Không đọc được tên phim: " + url);

    return Response.success({
        name: info.name,
        author: info.cast,
        cover: info.cover,
        description: info.description,
        detail: info.detail,
        url: url,
        type: "video",
        format: "series",
        ongoing: info.ongoing,
        genres: info.genres
    });
}
