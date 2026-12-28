// helper.js — ham dung chung cho HHTQ IO / Hoat Hinh Thuyet Minh (hoathinhthuyetminh.cc).
// Site dung WordPress theme haunmovies-child (HalimMovies):
//   - danh sach: article > a > .hm-poster (img, .hm-episode, .hm-quality) + h3
//   - chi tiet:  h1.entry-title, .hm-film-cover img, dl.hm-facts, .hm-full-description
//   - muc luc:   #halim-list-server li.halim-episode a (href=/phim-<slug>/<ep>-sv<N>.html)
//   - phat:      GET /wp-content/themes/haunmovies/player.php?episode_slug=...&server_id=...&post_id=...&nonce=...
//                + fallback Native HLS tu phimapi.com/phim/<slug> + webview (KHONG dung type auto).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

var PLAYER_PATH = "/wp-content/themes/haunmovies/player.php";

function originOf(url) {
    var m = String(url || "").match(/^(https?:\/\/[^\/]+)/i);
    return m ? m[1] : siteOrigin();
}

function unwrapCover(src) {
    var s = String(src === undefined || src === null ? "" : src).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (s.indexOf("http") === 0) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    return absUrl(s);
}

function toDetailUrl(url) {
    var u = absUrl(url);
    u = u.replace(/^https?:\/\/(?:www\.)?hhtq\.io/i, siteOrigin());
    var wm = u.match(/\/phim-([^\/\?#]+)\/[^\/\?#]+\.html/i);
    if (wm) return siteOrigin() + "/" + wm[1];
    var m = u.match(/\/(?:xem|phim)\/([^\/\?#]+)/i);
    if (m) return siteOrigin() + "/" + m[1];
    return u.replace(/\/+$/, "");
}

function slugFromUrl(url) {
    var u = String(url || "").split("?")[0].split("#")[0].replace(/\/+$/, "");
    var wm = u.match(/\/phim-([^\/]+)\/[^\/]+\.html$/i);
    if (wm) return wm[1];
    var om = u.match(/\/(?:xem|phim)\/([^\/]+)/i);
    if (om) return om[1];
    var pm = u.match(/^https?:\/\/[^\/]+\/([^\/]+)$/i);
    return pm ? pm[1] : "";
}

function episodeNumber(s) {
    var str = String(s || "");
    var m = str.match(/tap-(\d+)/i);
    if (!m) m = str.match(/\/(\d+)-sv\d+\.html/i);
    if (!m) m = str.match(/Tập\s*(\d+)/i);
    if (!m) m = str.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
}

function parseFilmCard(el) {
    if (!el) return null;
    var a = safeFirst(el.select("a[href]"));
    if (a === null) return null;
    var href = String(a.attr("href") || "");
    if (!href || href.charAt(0) === "#" || href.indexOf("wp-login") !== -1) return null;

    var link = absUrl(href).replace(/\/+$/, "");
    var name = "";
    var titleEl = safeFirst(el.select("h3, h2.entry-title, h4, .film-title, .title"));
    if (titleEl !== null) name = cleanText(titleEl.text());
    if (!name) name = cleanText(a.attr("title"));

    var img = safeFirst(el.select("img"));
    if (!name && img !== null) {
        name = cleanText(img.attr("alt")).replace(/^Poster\s+/i, "");
    }
    if (!name) name = cleanText(a.text());
    if (!name) return null;

    var cover = "";
    if (img !== null) {
        cover = unwrapCover(img.attr("data-src") || img.attr("data-original") || img.attr("src"));
    }

    var ep = "";
    var epEl = safeFirst(el.select(".hm-episode, span.episode, .badge"));
    if (epEl !== null) ep = cleanText(epEl.text());

    var qual = "";
    var qualEl = safeFirst(el.select(".hm-quality, span.status"));
    if (qualEl !== null) qual = cleanText(qualEl.text());

    var tag = ep;
    if (qual) tag = tag ? (tag + " · " + qual) : qual;

    var desc = "";
    var orgEl = safeFirst(el.select("p.original_title, .hm-original-title"));
    if (orgEl !== null) desc = cleanText(orgEl.text());

    return {
        name: name,
        cover: cover,
        link: link,
        description: desc,
        tag: tag,
        host: siteOrigin()
    };
}

function parseListPage(doc, currentPage) {
    var items = [];
    var seen = {};
    var cur = parseInt(currentPage, 10);
    if (isNaN(cur) || cur < 1) cur = 1;

    var cards = doc.select("article");
    if (cards.size() === 0) cards = doc.select("article.grid-item, .film-card");
    var i = 0;
    for (i = 0; i < cards.size(); i++) {
        var item = parseFilmCard(cards.get(i));
        if (item && !seen[item.link]) {
            seen[item.link] = true;
            items.push(item);
        }
    }

    var nextNum = cur + 1;
    var next = "";
    var nextEl = safeFirst(doc.select("a.next.page-numbers, a[href*='/page/" + nextNum + "']"));
    if (nextEl !== null) {
        var nh = String(nextEl.attr("href") || "");
        if (nh) next = absUrl(nh);
    }
    return { items: items, next: next };
}

function cfgField(html, key) {
    var text = String(html || "");
    var m = text.match(new RegExp("\"" + key + "\"\\s*:\\s*\"([^\"]*)\""));
    if (m) return m[1].replace(/\\\//g, "/");
    m = text.match(new RegExp("\"" + key + "\"\\s*:\\s*(\\d+)"));
    if (m) return m[1];
    return "";
}

function halimCfg(doc) {
    var html = "";
    try { html = String(doc.html()); } catch (e) { html = ""; }
    var nonce = "";
    var nm = html.match(/var\s+ajax_player\s*=\s*\{[^}]*"nonce"\s*:\s*"([^"]+)"/);
    if (nm) nonce = nm[1];
    if (!nonce) {
        var bodyEl = safeFirst(doc.select("body"));
        if (bodyEl !== null) nonce = String(bodyEl.attr("data-nonce") || "");
    }
    return {
        postId: cfgField(html, "post_id"),
        episodeSlug: cfgField(html, "episode_slug"),
        server: cfgField(html, "server") || "1",
        postUrl: cfgField(html, "post_url"),
        nonce: nonce
    };
}

function fetchPlayerSources(cfg, serverId, referer) {
    if (!cfg || !cfg.postId || !cfg.episodeSlug) return "";
    var sv = String(serverId || cfg.server || "1");
    var url = siteOrigin() + PLAYER_PATH
        + "?episode_slug=" + encodeURIComponent(cfg.episodeSlug)
        + "&server_id=" + encodeURIComponent(sv)
        + "&subsv_id="
        + "&post_id=" + encodeURIComponent(cfg.postId)
        + "&nonce=" + encodeURIComponent(cfg.nonce || "")
        + "&custom_var=";
    var r = null;
    try {
        r = pacedFetch(url, {
            headers: { "X-Requested-With": "XMLHttpRequest" },
            referer: referer || siteOrigin() + "/",
            minDelayMs: 250,
            maxDelayMs: 600,
            maxRetries: 1,
            timeout: 20000
        });
    } catch (e) {
        return "";
    }
    if (!r || !r.ok || !r.res) return "";
    var text = "";
    try { text = String(r.res.text() || ""); } catch (e2) { return ""; }
    if (!text) return "";
    try {
        var json = JSON.parse(text);
        if (json && json.data && json.data.sources) return String(json.data.sources);
    } catch (e3) {
    }
    return "";
}

function parseSources(sources) {
    var text = String(sources || "").replace(/\\\//g, "/");
    var out = { stream: "", embed: "" };
    var m = text.match(/https?:\/\/[^"'\s<>]+\.m3u8[^"'\s<>]*/i);
    if (m) out.stream = m[0];
    if (!out.stream) {
        m = text.match(/https?:\/\/[^"'\s<>]+\.mp4[^"'\s<>]*/i);
        if (m) out.stream = m[0];
    }
    m = text.match(/<iframe[^>]+src="([^"]+)"/i);
    if (m) out.embed = m[1];
    if (!out.embed) {
        m = text.match(/<iframe[^>]+src='([^']+)'/i);
        if (m) out.embed = m[1];
    }
    return out;
}

function resolvePhimApiTracks(slug, epNum) {
    var out = [];
    if (!slug) return out;
    var json = fetchJson("https://phimapi.com/phim/" + encodeURIComponent(slug), {
        referer: "https://phimapi.com/",
        timeout: 12000
    });
    if (!json || !json.episodes || !(json.episodes instanceof Array)) return out;
    var target = parseInt(epNum, 10) || 1;
    var s = 0;
    for (s = 0; s < json.episodes.length; s++) {
        var srv = json.episodes[s];
        var data = (srv && srv.server_data instanceof Array) ? srv.server_data : [];
        var label = (srv && srv.server_name) ? ("Native HLS (" + cleanText(srv.server_name) + ")") : ("Native HLS #" + (s + 1));
        var j = 0;
        for (j = 0; j < data.length; j++) {
            var it = data[j];
            if (!it || !it.link_m3u8) continue;
            var n = episodeNumber(it.slug) || episodeNumber(it.name);
            var isFull = String(it.slug || "").toLowerCase() === "full";
            if (n === target || (target <= 1 && isFull)) {
                out.push({ title: label, data: String(it.link_m3u8) });
                break;
            }
        }
    }
    return out;
}

function streamFromText(text) {
    var t = String(text || "").replace(/\\\//g, "/");
    if (!t) return "";
    var m = t.match(/https?:\/\/[^"'\s<>]+\.m3u8[^"'\s<>]*/i);
    if (m) return m[0];
    m = t.match(/https?:\/\/[^"'\s<>]+\.mp4[^"'\s<>]*/i);
    if (m) return m[0];
    return "";
}
