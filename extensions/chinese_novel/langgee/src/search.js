load('config.js');

function execute(key, page) {
    var keyword = getQuery(key, "keyword");
    var keywordSource = getQuery(key, "keyword_source");
    if (keyword && keywordSource) key = keyword;
    if (!keywordSource && String(key || "").indexOf("@") !== -1) {
        var parts = String(key).split("@");
        key = parts[0].replace(/^\s+|\s+$/g, "");
        keywordSource = String(parts[1] || "").replace(/^\s+|\s+$/g, "");
        if (keywordSource) {
            keywordSource = keywordSource.split(",").map(function(name) {
                name = name.replace(/^\s+|\s+$/g, "");
                var result = name;
                NOVEL_SOURCES.some(function(entry) {
                    if (entry.id === name.toLowerCase() || entry.name === name) {
                        result = entry.name;
                        return true;
                    }
                    return false;
                });
                return result;
            }).join(",");
        }
    }
    var currentPage = parseInt(page || "1", 10);
    if (!currentPage || currentPage < 1) currentPage = 1;
    var path = "/search?title=" + encodeURIComponent(key || "")
        + "&tab=" + encodeURIComponent("小说")
        + "&source=" + encodeURIComponent(keywordSource || getSelectedSource())
        + "&page=" + currentPage
        + "&disabled_sources=0";
    var json = parseApi(apiRequest(path));
    if (!json || json.code !== 0) {
        return Response.error(errorMessage(json, "Không thể tìm kiếm trên Langgee"));
    }
    var data = mapBooks(json.data);
    return Response.success(data, data.length ? String(currentPage + 1) : "");
}
