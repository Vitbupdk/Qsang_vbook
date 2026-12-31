var HG_METADATA_HOST = 'https://api5-normal-sinfonlineb.fqnovel.com';

function hongguoMetadataGuestId() {
    var id = '7';
    for (var i = 0; i < 18; i++) id += Math.floor(Math.random() * 10);
    return id;
}

function hongguoMetadataRequest(path, params, body, guest, timeout) {
    guest = guest || {device:hongguoMetadataGuestId(),install:hongguoMetadataGuestId()};
    var query = {ac:'wifi',aid:'8662',app_name:'novelread',channel:'update_64',device_brand:'Redmi',
        device_id:guest.device,device_platform:'android',device_type:'25053RT47C',dpi:'520',iid:guest.install,
        language:'zh',manifest_version_code:'73532',os:'android',os_api:'36',os_version:'16',
        resolution:'1280*2772',ssmix:'a',update_version_code:'73532',version_code:'73532',version_name:'7.3.5.32'};
    Object.keys(params).forEach(function(key) { query[key] = params[key]; });
    var url = HG_METADATA_HOST + path, headers, options = {timeout:timeout || 8000};
    if (body) {
        var text = JSON.stringify(body);
        var signed = HV_sign(url, query, HG_u8(text), Date.now());
        url = signed.url;
        headers = signed.headers;
        headers['Content-Type'] = 'application/json; charset=utf-8';
        options.method = 'POST';
        options.body = text;
    } else {
        url += '?' + Object.keys(query).sort().map(function(key) {
            return encodeURIComponent(key) + '=' + encodeURIComponent(query[key]);
        }).join('&');
        headers = fanqieSignHeaders(url, null, {aid:8662});
    }
    headers['User-Agent'] = 'com.phoenix.read/73532 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';
    headers.Accept = 'application/json';
    headers['X-XS-From-Web'] = '0';
    headers['Sdk-Version'] = '2';
    headers['Passport-Sdk-Version'] = '6031190';
    headers['X-SS-DP'] = '8662';
    headers['X-Tt-Store-Region'] = 'cn';
    headers['X-Tt-Store-Region-Src'] = 'did';
    options.headers = headers;
    var response = fetch(url, options);
    if (!response || !response.ok) throw new Error('Không tải được danh mục phim Hongguo.');
    var raw = String(response.text() || '');
    var payload = JSON.parse(raw.replace(/("(?:series_id|series_id_str|related_album_id|book_id|item_id|vid|first_vid|cell_id)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"'));
    if (path === '/reading/bookapi/plan/v' && Number(payload.code) === 101116 && payload.data === null) return [];
    if (Number(payload.code) !== 0 || !payload.data) throw new Error('Hongguo chưa trả dữ liệu danh mục.');
    return payload.data;
}

function hongguoEpisodeDirectory(id, expected) {
    var options = {detail_page_version:0,disable_digg_stat:false,disable_video_relate_book:false,
        need_all_video_definition:false,need_mp4_align:false,source:7,use_os_player:false,use_server_dns:false};
    var batch = {screen_width_px:'900'};
    Object.keys(options).forEach(function(key) { batch[key] = options[key]; });
    var routes = [
        ['video_detail/v1/', {series_id:id,biz_param:{detail_page_version:1,source:5,video_id_type:1}}],
        ['multi_video_detail/v1/', {series_id:id,biz_param:batch}],
        ['multi_video_detail/preload/v1', {series_id:id,dr_scene:'preload',biz_param:options}]
    ];
    for (var i = 0; i < routes.length; i++) {
        var data;
        try {
            data = hongguoMetadataRequest('/novel/player/' + routes[i][0], {}, routes[i][1], null, 4000);
        } catch (error) { continue; }
        var entry = data.video_data ? data : data[id] || (data.video_detail_data || {})[id];
        var detail = entry && entry.video_data;
        var rows = detail && detail.video_list;
        if (!detail || detail.disable_play || detail.has_permission === false ||
            String(detail.series_id_str || detail.series_id) !== id || !Array.isArray(rows) ||
            !rows.length || rows.length < expected || Number(detail.episode_cnt) !== rows.length ||
            hongguoHasMore(detail.has_more) || hongguoHasMore(entry.has_more)) continue;
        // Only replace public previews with a full directory for this exact season.
        var episodes = hongguoDetailEpisodes(rows, id, true);
        if (episodes.length) return episodes;
    }
    throw new Error('Hongguo chưa trả mục lục đầy đủ.');
}

function hongguoBrowseDirectory(id, expected) {
    var data = hongguoMetadataRequest('/reading/bookapi/directory/all_items/v/', {book_id:id,need_version:'true'});
    var rows = data.item_data_list, seen = {};
    var owner = data.book_info && data.book_info.book_id;
    if ((owner != null && String(owner) !== id) || !Array.isArray(rows) || !rows.length ||
        rows.length < expected || hongguoHasMore(data.has_more)) {
        throw new Error('Danh mục tập Hongguo chưa đầy đủ.');
    }
    return rows.map(function(row, index) {
        var vid = row && String(row.item_id || '');
        if (!row || (row.book_id != null && String(row.book_id) !== id) ||
            !/^\d{1,30}$/.test(vid) || seen[vid]) throw new Error('Danh mục Hongguo có ID tập không hợp lệ.');
        seen[vid] = true;
        return {vid:vid,vid_index:index+1,series_id:id};
    });
}

function hongguoSeasonCell(id, guest, timeout) {
    var data = hongguoMetadataRequest('/reading/bookapi/plan/v', {
        scene:10,from:'single_col_same_ip_series',offset:0,limit:0,total_chapter_num:0,
        current_chapter_num:0,post_id:0,is_horizontal_screen:false,bookstore_tab:0,bookstore_tab_type:0,
        book_id:id,filter_ids:id
    }, null, guest, timeout);
    if (!Array.isArray(data)) return null;
    for (var i = 0; i < data.length; i++) {
        var cell = data[i];
        if (cell && Array.isArray(cell.video_data) && cell.video_data.some(function(row) {
            return row && Number(row.season_index) > 0 && String(row.series_id_str || row.series_id) === id;
        })) return cell;
    }
    return null;
}

function hongguoHasRelatedSeasons(id) {
    var key = 'hg-related-seasons-v1|' + BASE_URL + '|' + id;
    try {
        var saved = JSON.parse(cacheStorage.getItem(key) || 'null');
        if (saved && typeof saved.related === 'boolean' && Date.now() < saved.expires) return saved.related;
    } catch (error) {}
    try {
        var cell = hongguoSeasonCell(id, null, 2500);
        var related = !!cell && cell.video_data.some(function(row) {
            if (!row || !(Number(row.season_index) > 0) || !String(row.title || row.series_title || '').trim()) return false;
            var sid = String(row.series_id_str || row.series_id || '');
            return /^\d{1,30}$/.test(sid) && sid !== id;
        });
        try { cacheStorage.setItem(key, JSON.stringify({related:related, expires:Date.now() + 15 * 60 * 1000})); } catch (error) {}
        return related;
    } catch (error) { return false; }
}

function hongguoSeriesSeasons(id, extended) {
    var maxPages = extended ? 8 : 3, deadline = Date.now() + 12000;
    var guest = {device:hongguoMetadataGuestId(),install:hongguoMetadataGuestId()};
    var cell = hongguoSeasonCell(id, guest);
    var seen = {}, seasons = [];
    var cursors = {}, page = 1;
    while (cell) {
        (cell.video_data || []).forEach(function(row) {
            if (!row) return;
            var sid = String(row.series_id_str || row.series_id || ''), season = Number(row.season_index);
            var title = String(row.title || row.series_title || '');
            if (!/^\d{1,30}$/.test(sid) || !title || !(season > 0) || seen[sid]) return;
            seen[sid] = true;
            var item = videoItem({series_id:sid,series_title:title,vid:row.vid,cover:row.cover,
                episode_cnt:row.episode_cnt,content_type:row.content_type,video_category_type:row.video_category_type});
            if (!/^\d{1,30}$/.test(String(row.vid || ''))) item.link = BASE_URL + '/detail?series_id=' + sid;
            if (row.disable_play === true || (row.subscribe_item && !(Number(row.episode_cnt) > 0))) {
                item.description = row.disable_play === true ? '暂不可播放' : '待上线';
            }
            seasons.push({id:sid,number:season,item:item});
        });
        if (!hongguoHasMore(cell.has_more) || page++ >= maxPages || (extended && Date.now() >= deadline)) break;
        var key = String(cell.cell_id_str || cell.cell_id || ''), offset = String(cell.next_offset || '');
        if (!/^\d{1,30}$/.test(key) || !/^[1-9]\d*$/.test(offset) || cursors[key + ':' + offset]) break;
        cursors[key + ':' + offset] = true;
        try {
            var next = hongguoMetadataRequest('/reading/bookapi/bookmall/cell/change/v', {
                cell_id:key,offset:offset,session_id:String(cell.session_id || ''),filter_ids:id
            }, null, guest);
            cell = next.cell_view;
        } catch (error) {
            if (!extended || !seasons.length) throw error;
            break;
        }
    }
    return seasons.sort(function(a,b) { return a.number - b.number; });
}

function hongguoSeasonTitle(title) {
    return String(title || '').replace(/(?:第[一二三四五六七八九十百零〇两\d]+[季部]|(?:season|s)\s*\d+)\s*$/i, '')
        .replace(/[\s，,、。．.!！?？：:·《》「」【】（）()\-]/g, '').toLowerCase();
}

function hongguoExpandSearchSeasons(items, keyword, shown) {
    var key = hongguoSeasonTitle(keyword), groups = {};
    if (key.length < 4) return items;
    var seed = items.filter(function(item) {
        var base = hongguoSeasonTitle(item.name);
        if (base.indexOf(key) < 0) return false;
        groups[base] = (groups[base] || 0) + 1;
        return true;
    }).filter(function(item) {
        var base = hongguoSeasonTitle(item.name);
        return groups[base] > 1 || (base === key && /第[一二三四五六七八九十百零〇两\d]+[季部]\s*$/.test(item.name));
    })[0];
    if (!seed) return items;
    var seasons = hongguoSeriesSeasons(seriesId(seed.link));
    if (seasons.length < 2) return items;
    var current = {};
    items.forEach(function(item) { current[seriesId(item.link)] = item; });
    seasons.forEach(function(season) { shown.push(season.id); });
    var inserted = false, out = [];
    items.forEach(function(item) {
        if (shown.indexOf(seriesId(item.link)) < 0) {
            out.push(item);
        } else if (!inserted) {
            seasons.forEach(function(season) { out.push(current[season.id] || season.item); });
            inserted = true;
        }
    });
    return out;
}
