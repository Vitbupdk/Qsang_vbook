// Scopes: MyDouyin/internal/app/hg_state.go and ShortPlay/models/search_results.dart.
// selected_items values: openhongguo/sdk/catalog.go (see OPENHONGGUO-NOTICE.txt).
load('discovery_data.js');
load('discovery.js');
function execute() {
    var groups = [
        {
            key:'filter_mode', title:'Chế độ', mode:'single', default:'search',
            options:[{title:'Tìm theo từ khóa',value:'search'},{title:'Duyệt theo điều kiện (không dùng từ khóa)',value:'browse'}]
        },
        {
            key: 'content_type', title: 'Loại nội dung (bỏ chọn để tìm tất cả)', mode: 'multi', default: [],
            options: [
                {title: 'Người thật', value: 'real'},
                {title: 'Hoạt hình', value: 'comic'},
                {title: 'AI', value: 'ai'}
            ]
        }
    ];
    return Response.success(groups.concat(hongguoDiscoveryFilterGroups()));
}
