load('config.js');
function execute() {
    try {
        var data = requestJson("/xlive/web-interface/v1/index/getList?platform=web");
        var sections = [], areas = [], seen = {};
        (data.area_entrance_v2 && data.area_entrance_v2.list || []).forEach(function (area) {
            var title = area.title;
            if (!title || seen[title]) return;
            seen[title] = true;
            areas.push({ name: title, action: { type: "list", name: title, script: "search.js", input: "zb:" + title } });
        });
        if (areas.length) sections.push({ type: "chip", title: "直播分区", items: areas });
        (data.room_list || []).forEach(function (group) {
            var items = liveCards(group.list || []);
            if (items.length) sections.push({
                type: "horizontal_list", shape: "movie",
                title: (group.module_info || {}).title || "直播", items: items
            });
        });
        return Response.success(sections);
    } catch (e) { return errorResponse(e); }
}
