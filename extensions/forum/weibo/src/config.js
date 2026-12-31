var BASE_URL = "https://m.weibo.cn";
var WEIBO_UA = "Mozilla/5.0 (Linux; Android 13; VBook) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
var WEIBO_LAST_ERROR = "";
var WEIBO_LOGIN_MESSAGE = "Hãy mở Weibo bằng trình duyệt VBook để đăng nhập/xác minh rồi thử lại.";
var WEIBO_NO_COVER = "https://raw.githubusercontent.com/duongden/vbook/main/nocover.png";

function wbTrim(value) {
    if (value === null || typeof value === "undefined") return "";
    return String(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function wbHeaders(extra) {
    var headers = {
        "Accept": "application/json,text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "User-Agent": WEIBO_UA,
        "Referer": BASE_URL + "/"
    };
    if (extra) {
        for (var key in extra) {
            if (extra.hasOwnProperty(key)) headers[key] = String(extra[key]);
        }
    }
    return headers;
}

function wbFetch(url, options) {
    options = options || {};
    options.headers = wbHeaders(options.headers || null);
    if (!options.timeout) options.timeout = 15000;
    return fetch(url, options);
}

function wbAbs(url) {
    url = wbTrim(url);
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
    if (url.charAt(0) === "/") return BASE_URL + url;
    return BASE_URL + "/" + url;
}

function wbBuildUrl(base, params) {
    var pairs = [];
    for (var key in params) {
        if (!params.hasOwnProperty(key)) continue;
        var value = params[key];
        if (value === null || typeof value === "undefined") continue;
        pairs.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
    }
    if (pairs.length === 0) return base;
    return base + (base.indexOf("?") >= 0 ? "&" : "?") + pairs.join("&");
}

function wbStripTags(html) {
    html = html === null || typeof html === "undefined" ? "" : String(html);
    return html.replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, "\"")
        .replace(/\s+\n/g, "\n")
        .replace(/\n\s+/g, "\n")
        .trim();
}

function wbEscapeHtml(text) {
    text = text === null || typeof text === "undefined" ? "" : String(text);
    return text.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function wbEscapeAttr(text) {
    return wbEscapeHtml(text).replace(/`/g, "&#96;");
}

function wbDecodeHtml(text) {
    text = text === null || typeof text === "undefined" ? "" : String(text);
    return text.replace(/&nbsp;|&#160;/gi, " ")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&amp;/gi, "&")
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&quot;/gi, "\"");
}

function wbCleanHtml(html) {
    html = html === null || typeof html === "undefined" ? "" : String(html);
    return html.replace(/<a[^>]*href=["'][^"']*["'][^>]*>/gi, "")
        .replace(/<\/a>/gi, "")
        .replace(/<span[^>]*>/gi, "")
        .replace(/<\/span>/gi, "")
        .replace(/<br\s*\/?>/gi, "<br>");
}

function wbTextHtmlToParagraphs(html) {
    html = wbCleanHtml(html);
    var icons = [];
    html = html.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, function (tag, src) {
        var url = wbAbs(wbDecodeHtml(src));
        if (!url) return "";
        var altMatch = tag.match(/\balt=["']([^"']*)["']/i);
        var alt = altMatch ? wbDecodeHtml(altMatch[1]) : "";
        var token = "__WB_ICON_" + icons.length + "__";
        icons.push('<img src="' + wbEscapeAttr(url) + '"' + (alt ? ' alt="' + wbEscapeAttr(alt) + '"' : "") + '>');
        return token;
    });
    html = html.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    html = html.replace(/<br\s*\/?>/gi, "\n");
    html = html.replace(/<\/?(?:div|p|section|article|blockquote|h[1-6])\b[^>]*>/gi, "\n");
    html = html.replace(/<[^>]+>/g, "");
    html = wbDecodeHtml(html);

    var parts = html.split(/\n+/);
    var output = "";
    for (var i = 0; i < parts.length; i++) {
        var line = wbTrim(parts[i]);
        if (!line) continue;
        var text = wbEscapeHtml(line);
        for (var j = 0; j < icons.length; j++) {
            text = text.replace(new RegExp("__WB_ICON_" + j + "__", "g"), icons[j]);
        }
        output += "<p>" + text + "</p>";
    }
    return output;
}

function wbNormalizeArticleHtml(html) {
    html = html === null || typeof html === "undefined" ? "" : String(html);
    if (!html) return "";

    var images = [];
    html = html.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, function (_, src) {
        var url = wbAbs(wbDecodeHtml(src));
        if (!url) return "";
        var token = "__WB_IMG_" + images.length + "__";
        images.push('<p><img src="' + wbEscapeAttr(url) + '"></p>');
        return "\n" + token + "\n";
    });

    html = html.replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
        .replace(/<\/?figure\b[^>]*>/gi, "\n")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<\/?(?:html|head|body|main|article|section|div|header|footer|nav|aside)\b[^>]*>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(?:p|h[1-6]|li|blockquote)>/gi, "\n")
        .replace(/<(?:p|h[1-6]|li|blockquote)\b[^>]*>/gi, "\n")
        .replace(/<a\b[^>]*>/gi, "")
        .replace(/<\/a>/gi, "")
        .replace(/<\/?(?:span|font|strong|b|em|i|u)\b[^>]*>/gi, "")
        .replace(/<[^>]+>/g, "");

    html = wbDecodeHtml(html);
    var parts = html.split(/\n+/);
    var output = "";
    for (var i = 0; i < parts.length; i++) {
        var line = wbTrim(parts[i]);
        if (!line) continue;
        var imgMatch = line.match(/^__WB_IMG_(\d+)__$/);
        if (imgMatch) {
            output += images[parseInt(imgMatch[1], 10)] || "";
        } else {
            output += "<p>" + wbEscapeHtml(line) + "</p>";
        }
    }
    return output.trim();
}

function wbImageUrl(pic) {
    if (!pic) return "";
    if (typeof pic === "string") return wbAbs(pic);
    // Use Weibo's mobile image for inline galleries; the large variant can be 2000px.
    if (pic.url) return wbAbs(pic.url);
    if (pic.large && pic.large.url) return wbAbs(pic.large.url);
    if (pic.pic_big) return wbAbs(pic.pic_big);
    return "";
}

function wbInlineImage(pic) {
    var url = wbImageUrl(pic);
    if (!url) return "";
    return '<p><img src="' + wbEscapeAttr(url) + '"></p>';
}

var WEIBO_GALLERY_WIDTH = 0;
function wbGalleryWidth() {
    if (WEIBO_GALLERY_WIDTH) return WEIBO_GALLERY_WIDTH;
    var width = 360, browser = null;
    try {
        if (typeof Engine !== "undefined" && Engine.newBrowser) {
            browser = Engine.newBrowser();
            browser.launch("about:blank", 1000);
            var measured = Number(String(browser.callJs("String(screen.width)", 2000).text()));
            if (measured >= 240 && measured <= 4096) width = measured;
        }
    } catch (e) {
    } finally {
        try { if (browser) browser.close(); } catch (e) {}
    }
    // The forum reader has 16dp side margins and a thin table border.
    WEIBO_GALLERY_WIDTH = Math.max(1, width - 34);
    return WEIBO_GALLERY_WIDTH;
}

function wbGalleryHtml(pics) {
    var urls = [];
    for (var i = 0; i < pics.length; i++) {
        var url = wbImageUrl(pics[i]);
        if (url) urls.push(url);
    }
    if (!urls.length) return "";
    if (urls.length === 1) return wbInlineImage(urls[0]);
    // The reader uses colgroup widths; td/img width attributes do not size columns.
    var columns = urls.length === 4 ? 2 : Math.min(3, urls.length);
    var columnWidth = Math.floor(wbGalleryWidth() / columns);
    var thumbnailSize = Math.max(1, columnWidth - 20);
    var html = '<table border="0" cellspacing="4" cellpadding="0"><colgroup>';
    for (var column = 0; column < columns; column++) html += '<col width="' + columnWidth + '">';
    html += "</colgroup><tbody>";
    for (var row = 0; row < urls.length; row += columns) {
        html += "<tr>";
        for (var col = row; col < Math.min(row + columns, urls.length); col++) {
            html += '<td valign="top"><img src="' + wbEscapeAttr(urls[col]) + '" width="' + thumbnailSize + '" height="' + thumbnailSize + '"></td>';
        }
        html += "</tr>";
    }
    return html + "</tbody></table>";
}

function wbArticleHtml(url) {
    var match = /^https?:\/\/(?:www\.)?weibo\.com\/ttarticle\/p\/show\?(?:[^#]*&)?id=(\d+)(?:[&#]|$)/.exec(String(url)) ||
        /^https?:\/\/card\.weibo\.com\/article\/m\/show\/id\/(\d+)(?:[/?#]|$)/.exec(String(url));
    if (!match) return "";
    try {
        var response = wbFetch("https://weibo.com/ttarticle/x/m/aj/detail?id=" + match[1], {timeout: 12000});
        if (!response || !response.ok) return "";
        var json = response.json();
        if (Number(json.code) !== 100000 || !json.data || !json.data.content) return "";
        return wbNormalizeArticleHtml(String(json.data.content));
    } catch (error) { return ""; }
}

function wbMblogIdFromUrl(url) {
    var match = wbAbs(url).match(/^https?:\/\/m\.weibo\.cn\/(?:detail|status)\/([0-9A-Za-z]+)\/?(?:[?#].*)?$/);
    return match ? match[1] : "";
}

function wbFetchJson(url) {
    WEIBO_LAST_ERROR = "";
    var res = wbFetch(url, { method: "GET" });
    if (!res || !res.ok) {
        WEIBO_LAST_ERROR = "Không tải được Weibo: HTTP " + (res ? res.status : "");
        return null;
    }
    var text = String(res.text());
    try {
        var json = JSON.parse(text);
        if (!(json && Number(json.ok) === 0 && /登录|login|authentication/i.test(String(json.msg || json.message || "")))) return json;
    } catch (error) {
        if (!/Sina Visitor System|passport\.weibo|passport\.sina/.test(text)) {
            WEIBO_LAST_ERROR = "Weibo không trả dữ liệu JSON hợp lệ. " + WEIBO_LOGIN_MESSAGE;
            return null;
        }
    }
    var html = wbBrowserHtml(url);
    try {
        return JSON.parse(String(Html.parse(html).select("body").text()));
    } catch (browserError) {
        WEIBO_LAST_ERROR = WEIBO_LOGIN_MESSAGE;
        return null;
    }
}

function wbFetchMblog(input) {
    var id = wbMblogIdFromUrl(input);
    if (!id) return null;
    var paths = ["/statuses/show?id=", "/api/statuses/show?id="];
    for (var i = 0; i < paths.length; i++) {
        var json = wbFetchJson(BASE_URL + paths[i] + encodeURIComponent(id));
        var mblog = json && Number(json.ok) === 1 ? json.data : json;
        if (mblog && (mblog.id || mblog.mid) && mblog.text !== undefined) {
            var actualId = String(mblog.id || mblog.mid);
            if (actualId === id || String(mblog.bid || "") === id) return wbExpandMblog(mblog);
        }
    }
    return null;
}

function wbExpandMblog(mblog) {
    if (mblog.isLongText && !(mblog.longText && mblog.longText.longTextContent)) {
        var json = wbFetchJson(BASE_URL + "/statuses/extend?id=" + encodeURIComponent(String(mblog.id || mblog.mid)));
        if (json && Number(json.ok) === 1 && json.data && json.data.longTextContent) {
            mblog.longText = { longTextContent: json.data.longTextContent };
        }
    }
    if (mblog.retweeted_status) wbExpandMblog(mblog.retweeted_status);
    return mblog;
}

function wbBrowserHtml(url) {
    if (typeof Engine === "undefined" || !Engine.newBrowser) return "";
    var b = Engine.newBrowser();
    try {
        b.setUserAgent(WEIBO_UA);
        b.block([".*\\.woff", ".*\\.woff2", ".*\\.ttf", ".*\\.mp4"]);
        var doc = b.launch(url, 15000);
        if (doc.select("title").text() === "登录 - 微博") return "";
        if (doc.select("pre").size()) return String(doc.html());
        return b.html(15000).html() + "";
    } catch (e) {
        try {
            return b.html().html() + "";
        } catch (e2) {
            return "";
        }
    } finally {
        try {
            b.close();
        } catch (e3) {
        }
    }
}

function wbMapMblog(mblog) {
    var text = wbStripTags(mblog && mblog.text ? mblog.text : "");
    if (!mblog || !(mblog.id || mblog.mid)) return null;
    var title = text.substring(0, 30);
    if (text.length > 30) title += "......";
    var cover = "";
    if (mblog && mblog.page_info && mblog.page_info.page_pic) cover = wbImageUrl(mblog.page_info.page_pic);
    if (!cover && mblog && mblog.pics && mblog.pics.length) cover = wbImageUrl(mblog.pics[0]);
    if (!cover && mblog && mblog.thumbnail_pic) cover = wbImageUrl(mblog.thumbnail_pic);
    if (!cover && mblog && mblog.user && mblog.user.profile_image_url) cover = wbImageUrl(mblog.user.profile_image_url);
    return {
        name: wbEscapeHtml(title) || "微博",
        link: BASE_URL + "/detail/" + (mblog.id || mblog.mid),
        cover: cover || WEIBO_NO_COVER,
        description: text,
        host: BASE_URL,
        author: mblog && mblog.user ? wbTrim(mblog.user.screen_name) : "",
        time: wbTrim(mblog.created_at),
        avatar: mblog.user ? wbImageUrl(mblog.user.profile_image_url) : "",
        replies: wbTrim(mblog.comments_count),
        tag: ""
    };
}

function wbCollectCards(cards, out) {
    if (!cards) return;
    for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        if (card && card.mblog) {
            var item = wbMapMblog(card.mblog);
            var duplicate = false;
            for (var j = 0; item && j < out.length; j++) {
                if (out[j].link === item.link) duplicate = true;
            }
            if (item && !duplicate) out.push(item);
        }
        if (card && card.card_group) wbCollectCards(card.card_group, out);
    }
}

function wbListResult(json, page, useSinceId) {
    if (!json) return Response.error(WEIBO_LAST_ERROR || WEIBO_LOGIN_MESSAGE);
    if (Number(json.ok) !== 1 || !json.data || !Array.isArray(json.data.cards)) {
        return Response.error(String(json.msg || "Không lấy được danh sách Weibo.") + " " + WEIBO_LOGIN_MESSAGE);
    }
    var data = [];
    wbCollectCards(json.data.cards, data);
    var next = data.length ? String(parseInt(page, 10) + 1) : "";
    var info = json.data.cardlistInfo;
    if (useSinceId) {
        next = data.length && info && info.since_id != null ? String(info.since_id) : "";
        if (next === "0" || next === String(page)) next = "";
    } else if (next && info && parseInt(info.page, 10) > parseInt(page, 10)) next = String(info.page);
    return Response.success(data, next);
}

function wbContainerUrl(containerid, page) {
    return wbBuildUrl(BASE_URL + "/api/container/getIndex", {
        containerid: containerid,
        page_type: "searchall",
        page: String(page || 1)
    });
}

function wbTopicInput(title) {
    if (title === "热门") {
        return BASE_URL + "/api/container/getIndex?containerid=102803&openApp=0&page={{page}}";
    }
    return BASE_URL + "/api/container/getIndex?containerid=100103type%3D1%26q%3D" + encodeURIComponent(title) + "%26t%3D&page_type=searchall&page={{page}}";
}

function wbNavTabs() {
    var titles = ["热门", "社会", "科技", "明星", "电影", "音乐", "情感", "时尚", "美妆", "摄影"];
    var data = [];
    for (var i = 0; i < titles.length; i++) {
        data.push({ title: titles[i], input: wbTopicInput(titles[i]), script: "gen.js" });
    }
    return data;
}

function wbVideoUrl(video) {
    var media = video.media_info || {}, urls = video.urls || {};
    var values = [media.stream_url_hd, media.mp4_720p_mp4, media.mp4_hd_mp4, media.stream_url, media.mp4_ld_mp4,
        urls.mp4_720p_mp4, urls.mp4_hd_mp4, urls.mp4_ld_mp4, video.stream_url_hd, video.stream_url];
    for (var i = 0; i < values.length; i++) {
        var url = wbDecodeHtml(wbTrim(values[i]));
        if (url.indexOf("//") === 0) url = "https:" + url;
        if (/^https?:\/\/[^\s<>"']+$/i.test(url)) return url;
    }
    return "";
}

function wbMblogHtml(mblog) {
    if (!mblog) return "";
    var text = mblog.longText && mblog.longText.longTextContent ? mblog.longText.longTextContent : mblog.text;
    var html = wbTextHtmlToParagraphs(text || "");
    if (mblog.pics && mblog.pics.length) {
        html += wbGalleryHtml(mblog.pics);
    }
    if (mblog.page_info && mblog.page_info.type === "article" && mblog.page_info.page_pic) {
        html += wbInlineImage(mblog.page_info.page_pic);
    }
    var video = mblog.page_info;
    if (video && video.type === "video") {
        var videoUrl = mblog.id || mblog.mid ? BASE_URL + "/detail/" + (mblog.id || mblog.mid) : wbAbs(video.page_url);
        // Forum post headers carry the Referer to the reader's media requests.
        if (/^https?:\/\//i.test(videoUrl)) {
            var poster = wbImageUrl(video.page_pic);
            var stream = wbVideoUrl(video);
            if (stream) html += '<video controls preload="none" playsinline src="' + wbEscapeAttr(stream) + '"' + (poster ? ' poster="' + wbEscapeAttr(poster) + '"' : '') + '></video>';
            else if (poster) html += '<p><a href="' + wbEscapeAttr(videoUrl) + '"><img src="' + wbEscapeAttr(poster) + '" alt="在微博页面播放视频"></a></p>';
            html += '<p><a href="' + wbEscapeAttr(videoUrl) + '">在微博页面播放视频</a></p>';
        }
    }
    if (mblog.retweeted_status) {
        var author = mblog.retweeted_status.user ? wbTrim(mblog.retweeted_status.user.screen_name) : "";
        html += "<blockquote><p>@" + wbEscapeHtml(author) + "</p>" + wbMblogHtml(mblog.retweeted_status) + "</blockquote>";
    }
    return html;
}
