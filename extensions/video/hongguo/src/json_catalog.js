load('sign.js');
load('config.js');
load('json_catalog_api.js');
function execute(input, page) {
    try {
        var route = JSON.parse(input), cursor = null;
        if (!route || (route.genre !== 'short_play' && route.genre !== 'comic_series') ||
            (route.field !== undefined && (HG_JSON_FIELDS.indexOf(route.field) < 0 || typeof route.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(route.id))) ||
            (route.field === undefined && route.id !== undefined)) throw new Error('Danh mục Duanju/Manju không hợp lệ.');
        var state = JSON.stringify({genre:route.genre,field:route.field || '',id:route.id || ''});
        if (page && page !== '1') {
            cursor = JSON.parse(page);
            if (!cursor || cursor.state !== state || !(cursor.offset > 0) || cursor.offset % 1 !== 0 || cursor.offset > 100000 ||
                typeof cursor.session !== 'string' || !cursor.session || cursor.session.length > 4096) throw new Error('Trang danh mục không khớp; hãy mở lại danh mục.');
        }
        var data = hongguoJsonCatalogRequest(route.genre, route.field || '', route.id || '', cursor, !cursor);
        if (!cursor && route.field) {
            var valid = data.selector_rows.some(function(row) {
                return row.type === route.field && Array.isArray(row.items) && row.items.some(function(item) { return String(item.selector_item_id) === route.id; });
            });
            if (!valid) throw new Error('ID danh mục đã thay đổi; hãy tải lại Genre.');
        }
        var items = [];
        collectVideos(data.video_data, items, {});
        if (data.video_data.length && !items.length) throw new Error('API trả phim Duanju/Manju không hợp lệ.');
        var next = '';
        if (hongguoHasMore(data.has_more) && items.length) {
            var offset = Number(data.next_offset), session = String(data.session_id || (cursor && cursor.session) || '');
            if (!(offset > (cursor ? cursor.offset : 0)) || offset % 1 !== 0 || offset > 100000 || !session || session.length > 4096) throw new Error('API trả trang kế tiếp không hợp lệ.');
            next = JSON.stringify({state:state,offset:offset,session:session});
        }
        return Response.success(items, next);
    } catch (e) { return Response.error(String(e.message || e)); }
}
