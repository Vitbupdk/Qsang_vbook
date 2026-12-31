load("config.js");

function execute(url, page) {
    var pageUrl = String(url);
    var useSinceId = /[?&]containerid=102803(?:&|$)/.test(pageUrl);
    var pageKey = useSinceId ? "since_id" : "page";
    page = page || (useSinceId ? "0" : "1");
    if (useSinceId) pageUrl = pageUrl.replace(/([?&])page=/, "$1since_id=");
    if (/\{\{(?:page|since_id)\}\}/.test(pageUrl)) pageUrl = pageUrl.replace(/\{\{(?:page|since_id)\}\}/, encodeURIComponent(page));
    else if (/[?&](?:page|since_id)=/.test(pageUrl)) pageUrl = pageUrl.replace(/([?&])(?:page|since_id)=[^&]*/, "$1" + pageKey + "=" + encodeURIComponent(page));
    else {
        var params = {};
        params[pageKey] = page;
        pageUrl = wbBuildUrl(pageUrl, params);
    }
    return wbListResult(wbFetchJson(pageUrl), page, useSinceId);
}
