// Catalog protocol from duanjuFQ/manjuFQ JSON; refresh selector IDs from the API, not the website.
var HG_JSON_FIELDS = ['category_dim_theme', 'category_dim_role', 'category_dim_epoch', 'sort', 'gender'];
var HG_JSON_TITLES = ['Đề tài', 'Nhân vật / thiết lập', 'Bối cảnh', 'Sắp xếp', 'Đối tượng'];
function hongguoJsonCatalogRequest(genre, field, id, cursor, panel) {
    var selected = {genre:[genre],online_time:[]};
    HG_JSON_FIELDS.forEach(function(key) { selected[key] = key === field ? [id] : []; });
    var url = 'https://api5-normal-sinfonlineb.fqnovel.com/reading/distribution/category/landpage/v:version/?aid=8662&app_name=novelread&version_code=70533&iid=1&device_platform=android';
    var body = JSON.stringify({req_scene:genre === 'comic_series' ? 'comic_series' : 'default',
        offset:cursor ? cursor.offset : 0,need_selector_panel:panel,limit:30,select_items:selected,
        session_id:cursor ? cursor.session : '',req_type:panel ? 'default' : 'only_content',client_req_type:3});
    var headers = fanqieSignHeaders(url, body, {aid:8662});
    headers['Content-Type'] = 'application/json; charset=utf-8';
    var response = fetch(url, {method:'POST',body:body,headers:headers,timeout:20000});
    if (!response || !response.ok) throw new Error('Không tải được danh mục JSON ' + genre + '.');
    var json = JSON.parse(String(response.text()).replace(/("(?:series_id|book_id|vid)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"'));
    var data = json.data;
    if (Number(json.code) !== 0 || !data || !Array.isArray(data.video_data) || (panel && !Array.isArray(data.selector_rows))) {
        throw new Error('API chưa trả danh mục Duanju/Manju hợp lệ.');
    }
    return data;
}
function hongguoGenreVietnamese(text) {
    text = String(text || '');
    if (!/[\u3400-\u9fff\uf900-\ufaff]/.test(text)) return text;
    var result = Qt.translate(text, 'vp', {first_capitalize:true});
    var translated = result && String(result.translateText || '').trim();
    if (!translated || /[\u3400-\u9fff\uf900-\ufaff]/.test(translated)) throw new Error('Không dịch được tên danh mục sang tiếng Việt; hãy thử lại.');
    return translated;
}
function hongguoJsonGenreItems() {
    var items = [];
    [['short_play','Duanju'],['comic_series','Manju']].forEach(function(group) {
        var data = hongguoJsonCatalogRequest(group[0], '', '', null, true), seen = {};
        items.push({title:group[1] + ' · Toàn bộ',input:JSON.stringify({genre:group[0]}),script:'json_catalog.js'});
        HG_JSON_FIELDS.forEach(function(key, index) {
            data.selector_rows.forEach(function(row) {
                if (row.type !== key || !Array.isArray(row.items)) return;
                row.items.forEach(function(item) {
                    var id = String(item.selector_item_id || ''), name = String(item.show_name || '').trim(), unique = key + '|' + id;
                    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || !name || name === '全部' || seen[unique]) return;
                    seen[unique] = true;
                    items.push({title:group[1] + ' · ' + HG_JSON_TITLES[index] + ' · ' + hongguoGenreVietnamese(name),
                        input:JSON.stringify({genre:group[0],field:key,id:id}),script:'json_catalog.js'});
                });
            });
        });
    });
    return items;
}
