// Category protocol and single-choice dimensions follow hongguoTV/DiscoveryFilters.kt.
var HG_DISCOVERY_FIELDS = ['category_dim_theme', 'category_dim_role', 'category_dim_epoch', 'sort', 'gender', 'online_time', 'creation_status', 'category_dim_art_style'];
var HG_DISCOVERY_TITLES = ['Đề tài', 'Nhân vật / thiết lập', 'Bối cảnh', 'Sắp xếp', 'Đối tượng', 'Thời gian lên sóng', 'Trạng thái (hoạt hình)', 'Phong cách hình ảnh (hoạt hình)'];
var HG_DISCOVERY_TYPES = {real:'short_play', comic:'comic_series', ai:'ai_series'};

// The comic endpoint still honors these creation_status values even when its panel omits the field.
var HG_COMIC_CREATION_STATUS = {type:'creation_status',items:[
    {show_name:'已完结', selector_item_id:'creation_status_0'},
    {show_name:'连载中', selector_item_id:'creation_status_1'}
]};

function hongguoDiscoveryRows(genre) {
    try {
        var saved = cacheStorage.getItem('hg-discovery-rows-v1-' + genre);
        if (saved) {
            var rows = JSON.parse(String(saved));
            if (Array.isArray(rows)) return rows;
        }
    } catch (e) {}
    return HG_DISCOVERY_ROWS[genre];
}

function hongguoDiscoveryFilterGroups() {
    var groups = [];
    HG_DISCOVERY_FIELDS.forEach(function(key, index) {
        var options = [{title:'Tất cả', value:'all'}], seen = {};
        (key === 'category_dim_art_style' || key === 'creation_status' ? ['comic_series'] : ['short_play', 'comic_series', 'ai_series']).forEach(function(genre) {
            var rows = hongguoDiscoveryRows(genre) || [];
            if (key === 'creation_status' && !rows.some(function(row) { return row.type === key; })) {
                rows = rows.concat([HG_COMIC_CREATION_STATUS]);
            }
            (rows || []).forEach(function(row) {
                if (row.type !== key || !Array.isArray(row.items)) return;
                row.items.forEach(function(item) {
                    var label = String(item.show_name || '').trim();
                    if (!label || label === '全部' || label === '全部类型' || seen[label]) return;
                    seen[label] = true;
                    options.push({title:label, value:label});
                });
            });
        });
        if (options.length > 1) groups.push({key:'browse_' + key, title:'Duyệt · ' + HG_DISCOVERY_TITLES[index], mode:'single', default:'all', options:options});
    });
    return groups;
}

function hongguoDiscoveryRequest(genre, selection, who, cursor) {
    var values = {device_platform:'android',os:'android',ssmix:'a',cdid:who.cdid,channel:'update_64',aid:'8662',app_name:'novelread',version_code:'73932',version_name:'7.3.9.32',manifest_version_code:'73932',update_version_code:'73932',resolution:'1320*2868',dpi:'360',device_type:'WKL-AN20',device_brand:'HONOR',language:'zh',os_api:'37',os_version:'17',ac:'wifi',host_abi:'arm64-v8a',iid:who.iid,device_id:who.device_id};
    var selected = {genre:[genre]};
    HG_DISCOVERY_FIELDS.forEach(function(key) {
        if (key !== 'category_dim_art_style' || (genre === 'comic_series' && selection[key])) {
            selected[key] = selection[key] ? [selection[key]] : [];
        }
    });
    var body = JSON.stringify({filter_ids:'',req_scene:genre === 'short_play' ? 'default' : genre,
        offset:cursor ? cursor.offset : 0,need_selector_panel:!cursor,limit:30,select_items:selected,
        session_id:cursor ? cursor.session : '',req_type:cursor ? 'only_content' : 'default',client_req_type:3});
    var signed = HV_sign('https://api5-normal-sinfonlineb.fqnovel.com/reading/distribution/category/landpage/v/', values, HG_u8(body), Date.now());
    signed.headers['Content-Type'] = 'application/json; charset=utf-8';
    var response = fetch(signed.url, {method:'POST',headers:signed.headers,body:body,timeout:15000});
    if (!response || !response.ok) throw new Error('Không tải được phân loại Hongguo.');
    var json = JSON.parse(String(response.text()).replace(/("(?:series_id|vid)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"'));
    var data = json.data;
    if (Number(json.code) !== 0 || !data || !Array.isArray(data.video_data) || (!cursor && !Array.isArray(data.selector_rows))) throw new Error('Hongguo chưa trả dữ liệu phân loại hợp lệ.');
    if (!cursor) {
        try { cacheStorage.setItem('hg-discovery-rows-v1-' + genre, JSON.stringify(data.selector_rows)); } catch (e) {}
    }
    return data;
}

function hongguoDiscovery(selected, page) {
    var genre = HG_DISCOVERY_TYPES[selected.content_type || 'all'], labels = {}, selection = {}, cursor = null, data;
    if (!genre) throw new Error('Chọn Người thật, Hoạt hình hoặc AI để duyệt theo điều kiện.');
    HG_DISCOVERY_FIELDS.forEach(function(key) {
        var value = selected['browse_' + key];
        if (value !== undefined && (typeof value !== 'string' || !value)) throw new Error('Điều kiện duyệt Hongguo không hợp lệ.');
        if (value && value !== 'all') labels[key] = value;
    });
    if (labels.category_dim_art_style && genre !== 'comic_series') {
        throw new Error('Phong cách hình ảnh chỉ áp dụng cho hoạt hình. Hãy đặt lại điều kiện này.');
    }
    if (labels.creation_status && genre !== 'comic_series') {
        throw new Error('Trạng thái này chỉ áp dụng cho hoạt hình. Hãy đặt lại điều kiện tương ứng.');
    }
    var excluded = String(selected.exclude_series || '');
    if (excluded && !/^\d{1,30}$/.test(excluded)) throw new Error('ID phim Hongguo không hợp lệ.');
    var state = JSON.stringify({genre:genre,labels:labels,exclude:excluded || undefined});
    if (page && page !== '1') {
        cursor = JSON.parse(String(page));
        var who = cursor.identity;
        if (cursor.state !== state || !(cursor.offset > 0) || cursor.offset % 1 !== 0 || typeof cursor.session !== 'string' || !cursor.session ||
            !who || !/^\d{1,30}$/.test(String(who.device_id)) || !/^\d{1,30}$/.test(String(who.iid)) || !/^[a-f0-9-]{36}$/.test(String(who.cdid)) ||
            !cursor.selection || typeof cursor.selection !== 'object' || Array.isArray(cursor.selection)) throw new Error('Trang duyệt không khớp bộ lọc; hãy bấm Áp dụng lại.');
        selection = cursor.selection;
    } else {
        who = HV_register();
        data = hongguoDiscoveryRequest(genre, {}, who, null);
        Object.keys(labels).forEach(function(key) {
            var row = data.selector_rows.filter(function(item) { return item.type === key; })[0];
            if (!row && key === 'creation_status' && genre === 'comic_series') row = HG_COMIC_CREATION_STATUS;
            var option = row && Array.isArray(row.items) && row.items.filter(function(item) { return String(item.show_name).trim() === labels[key]; })[0];
            if (!option || !/^[a-zA-Z0-9_-]{1,80}$/.test(String(option.selector_item_id))) throw new Error('Loại phim này không có lựa chọn “' + labels[key] + '”. Hãy đặt lại điều kiện tương ứng.');
            selection[key] = String(option.selector_item_id);
        });
    }
    if (cursor || Object.keys(selection).length) data = hongguoDiscoveryRequest(genre, selection, who, cursor);
    var items = [], seen = {}, excludedFound = false;
    data.video_data.forEach(function(video) {
        var id = String(video.series_id || ''), name = String(video.title || '').trim();
        if (!/^\d{1,30}$/.test(id) || (typeof video.series_id === 'number' && id.length > 15) || !name || seen[id] || video.disable_play === true) return;
        seen[id] = true;
        if (id === excluded) { excludedFound = true; return; }
        items.push({name:name,link:BASE_URL + '/detail?series_id=' + id,cover:hongguoCover(video.cover),description:String(video.episode_cnt || 0) + '集 · ' + String(video.video_desc || ''),host:BASE_URL});
    });
    if (data.video_data.length && !items.length && !excludedFound) throw new Error('Hongguo trả danh sách phim không hợp lệ.');
    var next = '';
    if ((data.has_more === true || data.has_more === 1) && (items.length || excludedFound)) {
        var offset = Number(data.next_offset), session = String(data.session_id || (cursor && cursor.session) || '');
        if (!(offset > (cursor ? cursor.offset : 0)) || offset % 1 !== 0 || !session || session.length > 4096) throw new Error('Hongguo trả trang duyệt kế tiếp không hợp lệ.');
        next = JSON.stringify({state:state,offset:offset,session:session,identity:who,selection:selection});
    }
    return Response.success(items, next);
}
