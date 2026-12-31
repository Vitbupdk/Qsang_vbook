var BASE_URL = 'https://viblo.asia';

function normalizeUrl(url) {
    return BASE_URL + String(url).replace(/^https?:\/\/[^/]+/, '').replace(/^\/?/, '/');
}
