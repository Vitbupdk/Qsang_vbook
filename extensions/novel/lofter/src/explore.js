function execute(input) {
    var collection=/^[#＃]/.test(input);
    // Intermediate authors/tags need explore item actions before opening a thread list.
    return Response.success([{id:collection ? "collections" : "discovery",type:"board_list",title:collection ? "合集" : "",script:collection ? "search.js" : "discover.js",input:input}]);
}
