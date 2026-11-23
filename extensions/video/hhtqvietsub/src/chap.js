// chap.js (video: buoc 1 cua chap -> track) — liet ke server phat duoc
// cua mot tap phim. Input la URL trang xem phim dang
// /-<slug>/tap-<n>-sv<sv>.html. Thu tu server (v4, task 246):
//   1. Native HLS tu PhimAPI khi tim thay dung tap (helper
//      resolvePhimApiTracks) — tap co tren PhimAPI phat thang .m3u8,
//      khong phu thuoc host embed cua tung tap.
//   2. Server cua site qua player.php: doc halim_cfg + nonce tu trang
//      xem phim, goi player.php lay sources; data la link stream truc
//      tiep neu sources co .m3u8/.mp4, nguoc lai la URL trang embed
//      trong iframe (track.js se giai tiep). Tap moi ngoai PhimAPI
//      (vd Tru Tien tap 94) di duong nay.
//   3. Webview Trang Nguon: chinh URL trang xem phim de track.js thu
//      lai player + PhimAPI roi moi nhung trang.
// Ban v3 chi tra 1 server player.php nen tap nao embed hong (tap 94
// dung host tenmienphu68 khac tap 1 streamc) la khong co du phong.
// Tai len: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    rateLimitDelay(siteOrigin(), 500, 1200);
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được trang tập phim: " + url);

    var cfg = halimCfg(doc);
    var um = url.match(/\/-?([^\/]+)\/(tap-[^\/\?\.]+?)(?:-sv(\d+))?\.html/i);
    var hhSlug = um ? um[1] : "";
    var epSlug = cfg.episodeSlug || (um ? um[2] : "");
    var sv = cfg.server || (um && um[3] ? um[3] : "1");
    var targetEp = episodeNumber(epSlug);
    var isFull = /full/i.test(epSlug);

    var hhTitle = "";
    var h1 = doc.select("h1.entry-title").first();
    if (h1 !== null) {
        hhTitle = cleanText(h1.text())
            .replace(/\s*Tập\s+.*$/i, "")
            .replace(/\s*(?:Vietsub|Thuyết Minh).*$/i, "")
            .replace(/^\s+|\s+$/g, "");
    }
    var hhOrig = "";
    var orgEl = doc.select("p.org_title, h2.org_title").first();
    if (orgEl !== null) hhOrig = cleanText(orgEl.text());
    var isSeries = doc.select("li.halim-episode").size() > 2 || targetEp > 1;
    var preferDub = sv === "2";

    var servers = [];
    var phimRes = { primary: [], secondary: [] };
    try {
        phimRes = resolvePhimApiTracks(hhSlug, hhTitle, hhOrig, targetEp, isFull, isSeries, preferDub);
    } catch (e) {
        phimRes = { primary: [], secondary: [] };
    }
    var i = 0;
    for (i = 0; i < phimRes.primary.length; i++) {
        servers.push(phimRes.primary[i]);
    }
    for (i = 0; i < phimRes.secondary.length; i++) {
        servers.push(phimRes.secondary[i]);
    }

    if (!cfg.postId || !cfg.episodeSlug) {
        servers.push({ title: "Mặc định", data: url });
    } else {
        var sources = fetchPlayerSources(cfg, url);
        var parsed = parseSources(sources);
        var data = parsed.stream || parsed.embed || url;
        servers.push({ title: "Server " + (cfg.server || "1"), data: data });
    }

    servers.push({ title: "Webview Trang Nguồn", data: url });
    return Response.success(servers);
}
