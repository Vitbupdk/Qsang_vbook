var BASE_URL = "https://tutienhoi.com";
try {
    if (typeof DOMAIN !== "undefined" && DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {}

var TTH_HEADERS = {
    "Referer": BASE_URL + "/",
    "Accept-Language": "vi-VN,vi;q=0.9"
};

function normalizeUrl(url) {
    var s = String(url || "").trim();
    if (!s) return BASE_URL;
    if (/^https?:\/\//i.test(s)) {
        return s.replace(/^https?:\/\/[^\/?#]+/i, BASE_URL);
    }
    if (s.indexOf("//") === 0) return "https:" + s;
    return BASE_URL + (s.charAt(0) === "/" ? s : "/" + s);
}

function absUrl(href) {
    var s = String(href || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    return BASE_URL + (s.charAt(0) === "/" ? s : "/" + s);
}

function cleanText(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
}

function decodeHtmlAttrJson(raw) {
    var s = String(raw || "");
    if (!s) return null;
    try {
        return JSON.parse(s);
    } catch (e1) {
        try {
            var unesc = s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
            return JSON.parse(unesc);
        } catch (e2) {
            return null;
        }
    }
}

function parseCards(doc) {
    var out = [];
    var seen = {};
    var cards = doc.select("article.tp-card");
    for (var i = 0; i < cards.size(); i++) {
        var card = cards.get(i);
        var links = card.select('a[href*="/chi-tiet-phim/"]');
        if (links.size() === 0) continue;
        var a = links.first();
        var href = a.attr("href");
        if (!href) continue;
        var link = normalizeUrl(href);
        if (seen[link]) continue;

        var title = "";
        var h3s = card.select("h3 a");
        if (h3s.size() > 0) title = cleanText(h3s.first().text());
        if (!title) title = cleanText(a.attr("title") || a.text());
        if (!title) continue;

        var cover = "";
        var descParts = [];
        var frames = card.select(".tp-card__frame[data-tp-peek]");
        if (frames.size() > 0) {
            var peek = decodeHtmlAttrJson(frames.first().attr("data-tp-peek"));
            if (peek) {
                if (peek.image) cover = absUrl(peek.image);
                if (Array.isArray(peek.tags)) {
                    for (var t = 0; t < peek.tags.length; t++) {
                        if (peek.tags[t] && peek.tags[t].label) descParts.push(peek.tags[t].label);
                    }
                }
                if (Array.isArray(peek.genres) && peek.genres.length > 0 && descParts.length < 2) {
                    descParts.push(peek.genres[0]);
                }
            }
        }
        if (!cover) {
            var imgs = card.select("img");
            if (imgs.size() > 0) {
                cover = absUrl(imgs.first().attr("src") || imgs.first().attr("data-src"));
            }
        }
        if (descParts.length === 0) {
            var metas = card.select(".tp-meta");
            if (metas.size() > 0) descParts.push(cleanText(metas.first().text()));
        }

        seen[link] = true;
        out.push({
            name: title,
            link: link,
            cover: cover,
            description: descParts.join(" · "),
            host: BASE_URL
        });
    }
    return out;
}

function hasNextPage(doc, html, currentPage) {
    var nextNum = currentPage + 1;
    var rx = new RegExp("[?&]page=" + nextNum + "(?:[^0-9]|$)");
    if (rx.test(String(html || ""))) return String(nextNum);
    var links = doc.select('a[href*="page="]');
    for (var i = 0; i < links.size(); i++) {
        var href = String(links.get(i).attr("href") || "");
        if (rx.test(href)) return String(nextNum);
    }
    return "";
}

function extractPlaybackFromHtml(html) {
    var raw = String(html || "");
    var hls = "";
    var mp4 = "";
    var subs = [];

    // Next.js RSC payload escapes quotes as \"playback\":{...}
    var unesc = raw.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    var mHls = /"playback"\s*:\s*\{[\s\S]{0,1200}?"hls_url"\s*:\s*"([^"]+)"/.exec(unesc);
    if (mHls && mHls[1]) hls = absUrl(mHls[1]);

    var mMp4 = /"playback"\s*:\s*\{[\s\S]{0,1200}?"mp4_url"\s*:\s*"([^"]+)"/.exec(unesc);
    if (mMp4 && mMp4[1]) mp4 = absUrl(mMp4[1]);

    var mSubArr = /"subtitles"\s*:\s*(\[[\s\S]{0,3000}?\])/.exec(unesc);
    if (mSubArr && mSubArr[1]) {
        try {
            var parsed = JSON.parse(mSubArr[1]);
            if (Array.isArray(parsed)) {
                for (var i = 0; i < parsed.length; i++) {
                    var item = parsed[i];
                    if (item && item.url) {
                        subs.push({
                            label: String(item.label || item.lang || "Phụ đề"),
                            language: String(item.lang || "vi"),
                            data: absUrl(item.url),
                            type: String(item.format || "srt")
                        });
                    }
                }
            }
        } catch (eSub) {}
    }

    // Fallback direct .m3u8 regex
    if (!hls) {
        var mDirect = /https?:\/\/[^"'\s<>]+\.m3u8[^"'\s<>]*/i.exec(unesc);
        if (mDirect) hls = mDirect[0];
    }

    return { hls: hls, mp4: mp4, subtitles: subs };
}
