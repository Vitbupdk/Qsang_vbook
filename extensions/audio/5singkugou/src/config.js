var BASE_URL = "https://5sing.kugou.com";
try {
    if (DOMAIN) BASE_URL = DOMAIN;
} catch (error) {
}

var SEARCH_URL = "http://search.5sing.kugou.com/home/json";
var API_URL = "https://5sapi.kugou.com/song/getSongUrl";
var USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";

function normalizeUrl(url) {
    return String(url || "").replace(/^https?:\/\/5sing\.kugou\.com/i, BASE_URL);
}

function absoluteUrl(url) {
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.indexOf("http") === 0) return url.replace(/^http:\/\//i, "https://");
    return BASE_URL + (url.indexOf("/") === 0 ? "" : "/") + url;
}

function cleanText(value) {
    return String(value || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").trim();
}

function songHandle(url) {
    var match = String(url || "").match(/\/(yc|fc|bz)\/([0-9]+)\.html/i);
    return match ? match[1].toLowerCase() + "$" + match[2] : "";
}

function typeName(type) {
    if (type === "yc") return "原创";
    if (type === "fc") return "翻唱";
    if (type === "bz") return "伴奏";
    return "";
}
