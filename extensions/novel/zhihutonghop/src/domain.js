var TC_BASE_URL = "https://ranhladoc.com";
var TC_HOST_PATTERN = /^(?:https?:)?\/\/(?:www\.)?(?:tiemchungot\.(?:com|net)|ranhladoc\.com)(?=[/?#]|$)/i;

function normalizeUpdatedDomain(url) {
    url = String(url || "").replace(/^(https?:\/\/[^/]+)\/(?:\.\.?\/)+/i, "$1/");
    return url.replace(/^(?:https?:)?\/\/(?:www\.)?doctruyenchill\.com(?=\/|$)/i, "https://doctruyenchill.com").replace(TC_HOST_PATTERN, TC_BASE_URL);
}
