// toc.js — muc luc tap phim tu vod_play_from / vod_play_url cua API MacCMS.
// Gop cac tap cung ten giua nhieu server (chap.js tra tat ca server cua tap do).
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    var id = extractVodId(url);
    if (!id) return Response.error("Không đọc được mã phim từ URL: " + url);

    var r = fetchVodById(id);
    if (!r.ok) return Response.error(r.error);
    var v = r.vod;

    if (isNsfwCategory(v.type_id, v.type_id_1, v.type_name)) {
        return Response.error("Nội dung thuộc danh mục 18+ đã bị ẩn khỏi catalog chung.");
    }

    var sources = parsePlaySources(v);
    if (sources.length === 0) return Response.error("Phim chưa có tập nào: " + url);

    var merged = [];
    var nameToIdx = {};
    var s = 0;
    for (s = 0; s < sources.length; s++) {
        var src = sources[s];
        var localSeen = {};
        var j = 0;
        for (j = 0; j < src.episodes.length; j++) {
            var baseName = src.episodes[j].name;
            localSeen[baseName] = (localSeen[baseName] || 0) + 1;
            var dispName = localSeen[baseName] > 1 ? (baseName + " (" + localSeen[baseName] + ")") : baseName;
            var pos = nameToIdx[dispName];
            if (pos === undefined) {
                nameToIdx[dispName] = merged.length;
                merged.push({ name: dispName, servers: [src.name] });
            } else {
                merged[pos].servers.push(src.name);
            }
        }
    }

    var detailUrl = detailUrlForId(id);
    var multi = sources.length > 1;
    var chapters = [];
    var k = 0;
    for (k = 0; k < merged.length; k++) {
        chapters.push({
            name: merged[k].name,
            url: detailUrl + "?idx=" + k + "&ep=" + encodeURIComponent(merged[k].name),
            description: multi ? merged[k].servers.join(", ") : "",
            lock: false,
            pay: false
        });
    }

    if (chapters.length === 0) return Response.error("Phim chưa có tập nào: " + url);
    return Response.success(chapters);
}
