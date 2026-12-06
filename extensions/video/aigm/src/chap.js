// chap.js — liet ke server phat cua mot tap phim (video: chap -> track).
// Uu tien boc stream .m3u8/.mp4 truc tiep; neu trang dung player JS dong
// (player-bridge/player-engine), tra URL trang xem that de track.js mo webview.
// Nap file config.js, file rate-limit.js, file helper.js. Thuan Rhino ES6.
load('config.js');
load('rate-limit.js');
load('helper.js');

function parseEpKey(u) {
    var s = String(u || "");
    var m = s.match(/[?&]ep=(\d+)-(\d+)/i) ||
        s.match(/\/sid\/(\d+)\/nid\/(\d+)/i) ||
        s.match(/\/play\/[A-Za-z0-9]+-(\d+)-(\d+)/i);
    return m ? { sid: m[1], nid: m[2], hasEp: true } : { sid: "1", nid: "1", hasEp: false };
}

function scanPlayDom(html, hash, ep, webUrl, add, labels, extra) {
    if (typeof Html === "undefined" || !Html || typeof Html.parse !== "function") return;
    var doc = Html.parse(html);
    if (!doc || typeof doc.select !== "function") return;
    var ifs = doc.select("video source[src], video[src], iframe[src], iframe[data-src]");
    if (ifs && typeof ifs.size === "function" && typeof ifs.get === "function") {
        for (var k = 0; k < ifs.size(); k++) {
            var el = ifs.get(k);
            if (!el || typeof el.attr !== "function") continue;
            var rs = pTrim(el.attr("src") || "");
            if (!rs || /^(about|javascript|data|blob):/i.test(rs)) rs = pTrim(el.attr("data-src") || "");
            var src = pNorm(rs, webUrl);
            if (pIsStream(src)) add("Native Video", { t: "native", s: src, u: webUrl });
            else if (pIsEmbed(src, webUrl) && /play|embed|video|m3u8|hls|stream|jx|parse/i.test(src + " " + el.attr("id") + " " + el.attr("class"))) {
                add("Player Embed", { t: "embed", e: src, u: webUrl });
            }
        }
    }
    var tabs = doc.select("a[data-sid], button[data-sid], li[data-sid], span[data-sid], a[data-line], button[data-line], span[data-line]");
    if (tabs && typeof tabs.size === "function" && typeof tabs.get === "function") {
        for (var t = 0; t < tabs.size(); t++) {
            var tb = tabs.get(t);
            if (!tb || typeof tb.attr !== "function" || typeof tb.text !== "function") continue;
            var sid = pTrim(tb.attr("data-sid") || tb.attr("data-line") || "");
            var tx = pTrim(tb.text()).replace(/\s+/g, " ");
            if (sid && tx && tx.length <= 24 && !/第\d+[集話期]/.test(tx) && !labels[sid]) labels[sid] = tx;
        }
    }
    var links = hash ? doc.select("a[href]") : null;
    if (links && typeof links.size === "function" && typeof links.get === "function") {
        for (var n = 0; n < links.size() && extra.length < 6; n++) {
            var a = links.get(n);
            if (!a || typeof a.attr !== "function") continue;
            var href = pTrim(a.attr("href") || "");
            if (href.indexOf("/play/" + hash) === -1 && href.indexOf("?ep=") !== 0) continue;
            var lk = parseEpKey(href);
            if (lk.hasEp && lk.nid === ep.nid && lk.sid !== ep.sid) {
                var lu = pNorm(href, webUrl);
                if (lu) extra.push({ title: labels[lk.sid] || ("線路 " + lk.sid), obj: { t: "line", u: lu, r: webUrl } });
            }
        }
    }
}

function execute(url) {
    var epUrl = pNorm(url, "");
    if (!epUrl) return Response.error("URL tập phim không hợp lệ.");
    var r = pFetch(epUrl, BASE_URL + "/");
    if (!r.ok) return Response.error(r.error);
    var html = r.text;
    var okPg = /page-play|player-bridge|player-engine|player-frame|data-pk|player_aaaa|player_data|MacPlayer|og:type["']\s+content=["']video/i.test(html);
    if (!okPg && (html.length < 200 || /nf-page|<title>\s*404|頁面未找到/.test(html))) {
        return Response.error("Tập phim không tồn tại hoặc đã bị gỡ.");
    }
    var ep = parseEpKey(epUrl);
    var hm = epUrl.match(/\/play\/([A-Za-z0-9]+)/);
    var cm = !hm ? html.match(/rel=["']canonical["']\s+href=["']([^"']*\/play\/([A-Za-z0-9]+))/i) : null;
    var hash = hm ? hm[1] : (cm ? cm[2] : "");
    var webUrl = (!hm && cm) ? (pNorm(cm[1], "") + "?ep=" + ep.sid + "-" + ep.nid) : epUrl;
    var out = [], seen = {}, labels = {}, extra = [];
    function add(title, obj) {
        var val = obj ? (obj.s || obj.e || obj.u || "") : "";
        if (!val) return;
        var key = obj.t + "|" + val;
        if (seen[key]) return;
        seen[key] = true;
        out.push({ title: pTrim(title) || "Server", data: JSON.stringify(obj) });
    }
    var media = pExtractMedia(html, webUrl);
    for (var i = 0; i < media.streams.length; i++) {
        var stUrl = media.streams[i];
        var tag = /\.mp4(\?|#|&|$)/i.test(stUrl) ? " (MP4)" : " (HLS)";
        var sLbl = media.from ? (media.from + (i > 0 ? (" " + (i + 1)) : "")) : ("Native " + (i + 1));
        add(sLbl + tag, { t: "native", s: stUrl, u: webUrl });
    }
    for (var j = 0; j < media.embeds.length; j++) {
        var eLbl = media.from ? (media.from + " (Embed)") : ("Player Embed " + (j + 1));
        add(eLbl, { t: "embed", e: media.embeds[j], u: webUrl });
    }
    try { scanPlayDom(html, hash, ep, webUrl, add, labels, extra); } catch (e) { }
    var pk = extractDataPk(html);
    if (pk) {
        var pkRes = fetchJson("/api.php/pk/q?k=" + encodeURIComponent(pk), { referer: webUrl });
        if (pkRes.ok && pkRes.data && pkRes.data.l && pkRes.data.l.length) {
            for (var pIdx = 0; pIdx < pkRes.data.l.length; pIdx++) {
                var pItem = pkRes.data.l[pIdx];
                if (!pItem || !pItem.u) continue;
                var su = pNorm(String(pItem.u).replace(/\\\//g, "/"), webUrl);
                if (!pIsStream(su)) continue;
                var sidKey = pItem.s !== undefined && pItem.s !== null ? String(pItem.s) : String(pIdx + 1);
                var sTag = /\.mp4(\?|#|&|$)/i.test(su) ? " (MP4)" : " (HLS)";
                var pLbl = labels[sidKey] || ("線路 " + sidKey);
                add(pLbl + sTag, { t: "native", s: su, u: webUrl });
            }
        }
    }
    var hasDirect = out.length > 0;
    if (!hasDirect && okPg) {
        var mainLbl = labels[ep.sid] || media.from || "Phát chính";
        add(mainLbl + " (Webview)", { t: "web", u: webUrl });
    }
    for (var x = 0; x < extra.length; x++) add(extra[x].title, extra[x].obj);
    if (hasDirect && okPg) add("Webview Trang Nguồn", { t: "web", u: webUrl });
    if (out.length === 0) return Response.error("Không tìm thấy nguồn phát cho tập này.");
    return Response.success(out);
}
