load('config.js');

function execute() {
    var data = [{
        title: "NOTE - Hướng dẫn sử dụng",
        input: "langgee_guide",
        script: "gen.js"
    }];
    getNovelSources().forEach(function(source) {
        var groups = splitDiscoverItems(getDiscoverItems(source));
        var ranks = groups.ranks.length ? groups.ranks : groups.genres;
        ranks.forEach(function(rank) {
            data.push({
                title: source + " · " + rank.title,
                input: normalizeDiscoverInput(rank.url),
                script: "gen.js"
            });
        });
    });
    return Response.success(data);
}
