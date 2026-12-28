// toc.js - danh sach tap phim tu trang /play/<hash> cua Gimy.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('rate-limit.js');
load('helper.js');

function looksLikeEpLabel(txt) {
    var s = cleanText(txt);
    if (!s || s.length > 40) return false;
    return /^(?:第?\s*\d+\s*[集話话期回]?|EP?\s*\d+|HD|BD|TC|TS|DVD|正片|全集|完結|預告|國語|粵語|中字)$/i.test(s);
}

function isNavEpLabel(txt) {
    return /^(?:上一集|下一集|上集|下集|立即播放|開始播放|播放|觀看歷史)$/.test(cleanText(txt));
}

function collectEpsFromDom(doc) {
    if (!doc) return [];
    var routeEls = safeSelect(doc, ".eps-box .episodes-route");
    var byRoute = [];
    if (routeEls && typeof routeEls.size === "function" && routeEls.size() > 0) {
        eachEl(routeEls, function (routeEl) {
            var list = [], seen = {};
            var links = safeSelect(routeEl, "a.ep[href]");
            if (!links || typeof links.size !== "function" || links.size() === 0) links = safeSelect(routeEl, "a[href]");
            eachEl(links, function (el) {
                var href = elAttr(el, "href");
                var label = cleanText(elAttr(el, "title") || elText(el));
                if (!href || isNavEpLabel(label)) return;
                var link = absUrl(href);
                if (!link || seen[link]) return;
                seen[link] = true;
                list.push({ name: label || ("第" + (list.length + 1) + "集"), url: link, description: "", lock: false, pay: false });
            });
            if (list.length > 0) byRoute.push(list);
        });
    } else {
        var flatLinks = safeSelect(doc, ".eps-box a.ep[href]");
        if (!flatLinks || typeof flatLinks.size !== "function" || flatLinks.size() === 0) flatLinks = safeSelect(doc, "a.ep[href]");
        var flat = [], flatSeen = {};
        eachEl(flatLinks, function (el) {
            var href = elAttr(el, "href");
            var label = cleanText(elAttr(el, "title") || elText(el));
            if (!href || isNavEpLabel(label)) return;
            var link = absUrl(href);
            if (!link || flatSeen[link]) return;
            flatSeen[link] = true;
            flat.push({ name: label || ("第" + (flat.length + 1) + "集"), url: link, description: "", lock: false, pay: false });
        });
        if (flat.length > 0) byRoute.push(flat);
    }
    if (!byRoute.length) return [];
    var best = byRoute[0];
    for (var i = 1; i < byRoute.length; i++) {
        if (byRoute[i].length > best.length) best = byRoute[i];
    }
    return best;
}

function execute(url) {
    url = normalizeUrl(url);
    var r = fetchWithMirrors(url, { accept: "text/html" });
    if (!r.ok) return Response.error(r.error);
    var html = r.text;
    if (!html || html.indexOf("nf-page") !== -1) {
        return Response.error("Không tìm thấy trang phim để đọc mục lục.");
    }

    var doc = safeParseHtml(html);
    var domEps = collectEpsFromDom(doc);
    if (domEps.length > 0) return Response.success(domEps);

    var hash = extractCanonicalHash(html, url);
    var player = extractPlayerAaaa(html);
    var pk = extractDataPk(html);
    var vodId = player && player.id ? player.id : "";
    if (!vodId) {
        var dm = url.match(/\/detail\/(\d+)(?:\.html)?/i);
        if (dm) vodId = dm[1];
    }
    var bySid = {};
    var sidOrder = [];
    var seen = {};
    var explicitCount = 0;
    var playLinkCount = 0;

    function pushEp(href, label) {
        if (!href) return;
        if (href.indexOf("/play/") !== -1) playLinkCount++;
        var text = cleanText(label);
        if (isNavEpLabel(text)) return;
        var info = parsePlayFromUrl(href, hash, vodId);
        if (!info) return;
        if (!info.explicit && !looksLikeEpLabel(text)) return;
        if (!text) text = "第" + info.nid + "集";
        if (text.length > 60) text = text.substring(0, 60);
        var link = absUrl(href);
        var key = info.sid + "|" + link;
        if (seen[key]) return;
        seen[key] = true;
        if (info.explicit) explicitCount++;
        if (!bySid[info.sid]) {
            bySid[info.sid] = [];
            sidOrder.push(info.sid);
        }
        bySid[info.sid].push({ name: text, url: link, description: "", lock: false, pay: false });
    }

    if (doc) {
        eachEl(safeSelect(doc, "a[href]"), function (el) {
            pushEp(elAttr(el, "href"), elText(el) || elAttr(el, "title"));
        });
    }
    if (sidOrder.length === 0) {
        var re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
        var m = null;
        while ((m = re.exec(html)) !== null) pushEp(m[1], m[2]);
    }

    if (sidOrder.length > 0 && (explicitCount > 0 || bySid[sidOrder[0]].length > 1)) {
        var bestSid = sidOrder[0];
        var i = 1;
        for (i = 1; i < sidOrder.length; i++) {
            if (bySid[sidOrder[i]].length > bySid[bestSid].length) bestSid = sidOrder[i];
        }
        return Response.success(bySid[bestSid]);
    }

    var baseNoHash = url.split("#")[0];
    var inlineSv = parseInlineServers(html);
    if (inlineSv.length > 0) {
        var bestIdx = 0, s = 1;
        for (s = 1; s < inlineSv.length; s++) {
            if (inlineSv[s].length > inlineSv[bestIdx].length) bestIdx = s;
        }
        var out = [], j = 0;
        for (j = 0; j < inlineSv[bestIdx].length; j++) {
            out.push({
                name: inlineSv[bestIdx][j].name,
                url: baseNoHash + "#s=" + bestIdx + "&n=" + (j + 1),
                description: "",
                lock: false,
                pay: false
            });
        }
        return Response.success(out);
    }

    if (doc) {
        var dataEps = [], seenData = {};
        eachEl(safeSelect(doc, "[data-url],[data-href],[data-play]"), function (el) {
            var v = elAttr(el, "data-url") || elAttr(el, "data-href") || elAttr(el, "data-play");
            if (!v || seenData[v]) return;
            if (isDirectStreamPath(absUrl(v)) || (hash && v.indexOf("/play/" + hash) !== -1)) {
                seenData[v] = true;
                dataEps.push({ name: elText(el) || ("第" + (dataEps.length + 1) + "集"), url: absUrl(v), description: "", lock: false, pay: false });
            }
        });
        if (dataEps.length > 0) return Response.success(dataEps);
    }

    if (player || pk || findStreamInHtml(html)) {
        var singleName = "";
        if (doc) {
            var sp = safeSelect(doc, ".watch-title span");
            if (sp && typeof sp.first === "function" && sp.first()) singleName = elText(sp.first());
        }
        return Response.success([{ name: singleName || "第01集 / 正片", url: baseNoHash, description: "", lock: false, pay: false }]);
    }

    return Response.error("Không đọc được danh sách tập từ Gimy (len=" + html.length + ", playLinks=" + playLinkCount + ").");
}
