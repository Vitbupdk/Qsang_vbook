var BASE_URL = 'https://www.suduguu.com';
try {
    if (CONFIG_URL) {
        BASE_URL = CONFIG_URL;
    }
} catch (error) {
}

function normalizeUrl(url) {
    url = (url || "") + "";
    url = url.replace(/^https?:\/\/(?:www\.)?(?:sudugu\.(?:com|org)|suduguu\.com)(?=\/|$)/i, BASE_URL);
    if (url.indexOf("http") !== 0) {
        url = BASE_URL + "/" + url.replace(/^\/+/, "");
    }
    return url;
}

function absoluteUrl(url) {
    url = (url || "") + "";
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (url.indexOf("http") === 0) {
        return url.replace(/^https?:\/\/(?:www\.)?(?:sudugu\.(?:com|org)|suduguu\.com)(?=\/|$)/i, BASE_URL);
    }
    return BASE_URL + "/" + url.replace(/^\/+/, "");
}
