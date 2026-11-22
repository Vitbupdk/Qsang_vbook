// chap.js (video: buoc 1 cua chap -> track) — liet ke cac server phat cua
// mot tap short drama tren 91成人短剧 (/duanju/<id>-<slug>/<n>/).
// Site chi co 1 server (API playback cua chinh site), tra ve 1 muc voi data
// la JSON {dramaId, ep, playUrl} de track.js POST lay link .m3u8 luc Play.
// Tai len: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var parsed = parsePlayUrl(url);
    if (!parsed) return Response.error("Không đọc được số tập từ URL: " + url);
    return Response.success([{
        title: "Phát chính (Native HLS)",
        data: JSON.stringify({
            dramaId: parsed.dramaId,
            ep: parsed.ep,
            playUrl: url
        })
    }]);
}
