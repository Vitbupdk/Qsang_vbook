// chap.js (video: buoc 1 cua chap -> track) — liet ke server phat cua mot tap
// tren hoathinhthuyetminh.cc:
//   1. Native HLS tu PhimAPI (neu tim thay dung tap cua phim).
//   2. Cac server chinh thuc cua trang (Vietsub / Thuyet minh) qua player.php.
//   3. Webview Trang Nguon du phong (KHONG bao gio dung type auto).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được trang tập phim: " + url);

    var cfg = halimCfg(doc);
    var slug = slugFromUrl(url);
    var epNum = episodeNumber(cfg.episodeSlug) || episodeNumber(url);

    var tracks = [];
    var seen = {};
    var i = 0;

    try {
        var phimTracks = resolvePhimApiTracks(slug, epNum);
        for (i = 0; i < phimTracks.length; i++) {
            if (!seen[phimTracks[i].data]) {
                seen[phimTracks[i].data] = true;
                tracks.push(phimTracks[i]);
            }
        }
    } catch (e0) {
    }

    var svTabs = doc.select("#halim-list-server ul.nav-tabs li");
    var svFound = [];
    for (i = 0; i < svTabs.size(); i++) {
        var li = svTabs.get(i);
        var cls = String(li.attr("class") || "");
        var sm = cls.match(/server-(\d+)/);
        var svId = sm ? sm[1] : String(i + 1);
        var svName = cleanText(li.text()) || ("Server " + svId);
        svFound.push({ id: svId, name: svName });
    }
    if (svFound.length === 0) {
        svFound.push({ id: cfg.server || "1", name: "Server " + (cfg.server || "1") });
    }

    for (i = 0; i < svFound.length; i++) {
        var sv = svFound[i];
        var payload = JSON.stringify({
            type: "player",
            url: url,
            postId: cfg.postId,
            episodeSlug: cfg.episodeSlug,
            serverId: sv.id,
            nonce: cfg.nonce,
            slug: slug,
            epNum: epNum
        });
        if (!seen[payload]) {
            seen[payload] = true;
            tracks.push({ title: sv.name + " (Site)", data: payload });
        }
    }

    tracks.push({
        title: "Webview Trang Nguồn",
        data: JSON.stringify({ type: "web", url: url })
    });
    return Response.success(tracks);
}
