load('sign.js');
load('config.js');
load('crypto.js');
load('comment_sign.js');
load('playback_v5.js');
load('playback_api.js');
load('discovery.js');
load('series_metadata.js');
function execute(keyword, page, filters) {
    try {
        var selected = JSON.parse(filters || '{}');
        if (!selected || typeof selected !== 'object' || Array.isArray(selected)) throw new Error('Bộ lọc tìm kiếm Hongguo không hợp lệ.');
        var types = {real: 'content_type_short_play', comic: 'content_type_dynamic_comic', ai: 'content_type_ai_dynamic_comic'};
        var values = selected.content_type === undefined ? [] : selected.content_type;
        if (typeof values === 'string') values = values === 'all' ? [] : [values];
        if (!Array.isArray(values)) throw new Error('Loại nội dung Hongguo không hợp lệ. Hãy đặt lại bộ lọc.');
        var contentTypes = [];
        values.forEach(function(value) {
            if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(types, value)) throw new Error('Loại nội dung Hongguo không hợp lệ. Hãy đặt lại bộ lọc.');
            if (contentTypes.indexOf(value) < 0) contentTypes.push(value);
        });
        contentTypes.sort();
        var mode = selected.filter_mode === undefined ? 'search' : selected.filter_mode;
        if (mode !== 'search' && mode !== 'browse') throw new Error('Chế độ lọc Hongguo không hợp lệ.');
        if (mode === 'browse') {
            if (contentTypes.length !== 1) throw new Error('Duyệt theo điều kiện cần chọn đúng một loại nội dung.');
            selected.content_type = contentTypes[0];
            return hongguoDiscovery(selected, page);
        }
        HG_DISCOVERY_FIELDS.forEach(function(key) {
            var value = selected['browse_' + key];
            if (value !== undefined && value !== 'all') throw new Error('Các mục “Duyệt” dùng trong chế độ Duyệt theo điều kiện. Hãy đổi chế độ để áp dụng.');
        });
        if (!String(keyword || '').trim()) return Response.success([], '');
        if (contentTypes.length > 1) return hongguoMultiTypeSearch(keyword, page, types, contentTypes);
        var firstPage = !page || page === '1';
        var cursor = firstPage ? '0' : String(page), shown = [];
        if (cursor.indexOf('hg-seasons:') === 0) {
            var state = JSON.parse(cursor.slice(11));
            cursor = String(state.cursor || '');
            shown = state.shown || [];
        }
        for (var attempt = 0; attempt < 2; attempt++) {
            var result = hongguoSearchPage(keyword, cursor, types[contentTypes[0]]);
            var items = result.items, next = result.next;
            if (items.length && firstPage && !contentTypes.length) {
                try { items = hongguoExpandSearchSeasons(items, keyword, shown); } catch (error) {}
            } else if (shown.length) {
                items = items.filter(function(item) { return shown.indexOf(seriesId(item.link)) < 0; });
            }
            if (items.length || !next) {
                if (next && shown.length) next = 'hg-seasons:' + JSON.stringify({cursor:next,shown:shown});
                return Response.success(items, next);
            }
            cursor = next;
        }
        throw new Error('Hongguo chưa trả phim hợp lệ ở các trang tiếp theo. Hãy thử lại trang này.');
    } catch (e) { return Response.error(String(e.message || e)); }
}

function hongguoSearchPage(keyword, cursor, type) {
    var params = {query:keyword, tab_type:11, passback:cursor};
    if (type) params.selected_items = type;
    var json;
    try {
        json = request('/bookapi/search/tab/v:version/', params, 5000);
    } catch (error) {
        if (!/^(502|503|504)$/.test(String(error.hgHttpStatus))) throw error;
        json = request('/bookapi/search/tab/v:version/', params, 5000);
    }
    var tabs = json.search_tabs || (json.data || {}).search_tabs, items = [];
    if (!Array.isArray(tabs)) {
        var flat = (json.data || {}).video_data;
        if (flat && typeof flat === 'object') {
            collectVideos(flat, items, {});
            return {items:items, next:''};
        }
        throw new Error('API Hongguo chưa trả danh sách tab tìm kiếm.');
    }
    for (var i = 0; i < tabs.length; i++) {
        if (Number(tabs[i].tab_type) !== 11) continue;
        collectVideos(tabs[i].data, items, {});
        var next = hongguoHasMore(tabs[i].has_more) ? String(tabs[i].passback || '') : '';
        return {items:items, next:next === cursor ? '' : next};
    }
    throw new Error('Hongguo chưa trả tab phim được yêu cầu. Hãy thử lại sau; đây không phải kết quả tìm kiếm rỗng.');
}

// Keep a separate upstream passback per type; this host returns empty for comma-joined types.
function hongguoMultiTypeSearch(keyword, page, values, types) {
    var signature = types.join('|'), state;
    if (!page || page === '1') {
        state = {query:String(keyword),types:signature,pages:types.map(function(type) {
            return {type:type,next:'',done:false};
        }),seen:[]};
    } else {
        if (typeof page !== 'string' || page.length > 131072 || page.indexOf('hg-multi:') !== 0) throw new Error('Trang tìm kiếm không khớp bộ lọc; hãy tìm lại.');
        state = JSON.parse(page.slice(9));
        if (!state || state.query !== String(keyword) || state.types !== signature || !Array.isArray(state.pages) ||
            state.pages.length !== types.length || !Array.isArray(state.seen) || state.seen.length > 5000 ||
            state.seen.some(function(id) { return typeof id !== 'string' || !/^\d{1,30}$/.test(id); })) throw new Error('Trang tìm kiếm không khớp bộ lọc; hãy tìm lại.');
    }
    state.pages.forEach(function(part, index) {
        if (!part || part.type !== types[index] || typeof part.next !== 'string' || part.next.length > 16384 || typeof part.done !== 'boolean') throw new Error('Cursor tìm kiếm Hongguo không hợp lệ.');
    });
    var items = [], seen = {}, failed = {}, failure = '', pending = false;
    state.seen.forEach(function(id) { seen[id] = true; });
    for (var round = 0; round < 2; round++) {
        state.pages.forEach(function(part) {
            if (part.done || failed[part.type]) return;
            var result;
            try {
                result = hongguoSearchPage(keyword, part.next || '0', values[part.type]);
            } catch (error) {
                failed[part.type] = true;
                failure = String(error.message || error);
                return;
            }
            result.items.forEach(function(item) {
                var id = seriesId(item.link);
                if (!seen[id]) { seen[id] = true; items.push(item); }
            });
            part.done = !result.next;
            part.next = result.next;
        });
        pending = state.pages.some(function(part) { return !part.done; });
        if (items.length || !state.pages.some(function(part) { return !part.done && !failed[part.type]; })) break;
    }
    state.seen = Object.keys(seen);
    if (state.seen.length > 5000) throw new Error('Danh sách tìm kiếm đã đạt giới hạn phiên. Hãy bắt đầu tìm kiếm mới.');
    if (!items.length && failure) throw new Error(failure);
    if (!items.length && pending) throw new Error('Hongguo chưa trả thêm phim hợp lệ. Hãy thử lại trang này.');
    var token = pending ? 'hg-multi:' + JSON.stringify(state) : '';
    if (token.length > 131072) throw new Error('Cursor tìm kiếm quá lớn. Hãy bắt đầu tìm kiếm mới.');
    return Response.success(items, token);
}
