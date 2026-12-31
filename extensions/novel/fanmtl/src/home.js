load('config.js');
function execute() {
    return Response.success([
        { title: "Most Popular", input: "/list/all/all-onclick-0.html", script: "gen.js" },
        { title: "Recent Novels", input: "/list/all/all-newstime-0.html", script: "gen.js" },
        { title: "Latest Updates", input: "/list/all/all-lastdotime-0.html", script: "gen.js" },
        { title: "Completed", input: "/list/all/Completed-newstime-0.html", script: "gen.js" },
        { title: "Ongoing", input: "/list/all/Ongoing-newstime-0.html", script: "gen.js" }
    ]);
}

