load("domain.js");
load("sources.js");
function execute() {
    var source = selectedSource();
    var result = [];
    for (var i = 0; i < source.home.length; i++) result.push(sourceEntry(source, source.home[i][0], source.home[i][1]));
    return Response.success(result);
}
