load('discovery_data.js');
load('discovery.js');

function execute() {
    var groups = [['real','真人剧'],['comic','漫剧'],['ai','AI剧']];
    var facets = [['category_dim_theme','题材'],['category_dim_role','角色设定'],['category_dim_epoch','背景']];
    var entries = [];
    groups.forEach(function(group) {
        var content = group[0], prefix = group[1], rows = hongguoDiscoveryRows(HG_DISCOVERY_TYPES[content]);
        entries.push({title:prefix + ' · 全部',input:JSON.stringify({content_type:content}),script:'genre_list.js'});
        var dimensions = content === 'comic' ? facets.concat([['category_dim_art_style','画风']]) : facets;
        dimensions.forEach(function(facet) {
            var options = rows.filter(function(row) { return row.type === facet[0]; })[0];
            if (!options || !Array.isArray(options.items)) return;
            var seen = {};
            options.items.forEach(function(item) {
                var name = String(item.show_name || '').trim();
                if (!name || name === '全部' || name === '全部类型' || seen['$' + name]) return;
                seen['$' + name] = true;
                var selection = {content_type:content};
                selection['browse_' + facet[0]] = name;
                entries.push({title:prefix + ' · ' + facet[1] + ' · ' + name,
                    input:JSON.stringify(selection),script:'genre_list.js'});
            });
        });
    });
    return Response.success(entries);
}
