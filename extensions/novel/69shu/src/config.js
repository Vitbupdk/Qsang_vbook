var BASE_URL = "https://www.69shuba.com";
var CDN_URL = "https://static.69shuba.com";
try {
    if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/+$/, "");
} catch (error) {
}

function normalizeUrl(url) {
    var path = String(url).trim().replace(/^(?:https?:)?\/\/[^/]+/i, "");
    return BASE_URL + "/" + path.replace(/^\/+/, "");
}

function bookId(url) {
    var match = String(url).match(/\/(?:book|b|c|txt)\/(\d+)(?:\.html?)?\/?(?:[?#].*)?$/i);
    return match ? match[1] : "";
}

function loadError(section, status) {
    if (status === 403 || status === 429) {
        return Response.error("69shu giới hạn truy cập (HTTP " + status + "). Hãy mở nguồn trong trình duyệt vBook để kiểm tra hoặc thử lại sau.");
    }
    return Response.error("Không tải được " + section + " trên 69shu" + (status ? " (HTTP " + status + ")" : "."));
}

var WEBVIEW_UA = "Mozilla/5.0 (Linux; Android 13; SM-S901U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.6422.165 Mobile Safari/537.36";
try {
    var androidUa = UserAgent.android() + "";
    if (androidUa.indexOf("Mozilla") === 0) WEBVIEW_UA = androidUa;
} catch (error) {
}

var HEADERS = {
    "User-Agent": WEBVIEW_UA,
    "Referer": BASE_URL + "/",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Upgrade-Insecure-Requests": "1"
};

var HOME_ITEMS = [
    { title: "人气", input: "/novels/monthvisit_0_0_{{page}}.htm", script: "gen.js" },
    { title: "人气全本", input: "/novels/monthvisit_0_1_{{page}}.htm", script: "gen.js" },
    { title: "推荐", input: "/novels/allvote_0_0_{{page}}.htm", script: "gen.js" },
    { title: "最新更新", input: "/last", script: "update.js" },
    { title: "男生推荐", input: "/novels/male", script: "gen.js" },
    { title: "女生推荐", input: "/novels/female", script: "gen.js" },
    { title: "连载全部分类", input: "/novels/monthvisit_0_2_{{page}}.htm", script: "gen.js" },
    { title: "Ghi chú", input: "browser_search_note", script: "home.js" }
];
