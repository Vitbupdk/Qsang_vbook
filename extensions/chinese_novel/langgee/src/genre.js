load('config.js');

function execute() {
    var data = [];
    var seen = {};
    getNovelSources().forEach(function(source) {
        var groups = splitDiscoverItems(getDiscoverItems(source));
        groups.genres.forEach(function(item) {
            var input = normalizeDiscoverInput(item.url);
            var key = source + "|" + input;
            if (!input || seen[key]) return;
            seen[key] = true;
            data.push({
                title: source + " · " + item.title,
                input: input,
                script: "gen.js"
            });
        });
    });
    return Response.success(data);
}
