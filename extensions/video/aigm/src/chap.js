// chap.js (video: buoc 1 cua chap -> track) — liet ke cac tuyen phat
// cua mot tap phim tren aigm.tv (/play/<id>?ep=<mua>-<tap>).
// Mo trang xem, doc cac nut tuyen phat (data-url/data-src/... hoac
// iframe player); moi tuyen la mot muc {title, data} — data la JSON
// {kind, src, watch} de track.js giai luc bam Play (link stream co the
// het han theo phien nen khong giai truoc o day).
// Neu trang khong lo tuyen nao (giao dien render bang JS), tra mot muc
// duy nhat "Mặc định" tro ve chinh trang xem — track.js se tu giai
// stream tu trang do.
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
    url = normalizeUrl(url);
    var watchUrl = url;
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(watchUrl, MIRROR_LIST);
    if (!doc) return Response.error("Không tải được trang xem: " + watchUrl);

    var found = parseServers(doc, watchUrl);
    var servers = [];
    var i = 0;
    for (i = 0; i < found.length; i++) {
        servers.push({
            title: found[i].label,
            data: JSON.stringify({
                kind: found[i].kind,
                src: found[i].src,
                watch: watchUrl
            })
        });
    }

    if (servers.length === 0) {
        servers.push({
            title: "Mặc định",
            data: JSON.stringify({ kind: "watch", src: watchUrl, watch: watchUrl })
        });
    }
    return Response.success(servers);
}
