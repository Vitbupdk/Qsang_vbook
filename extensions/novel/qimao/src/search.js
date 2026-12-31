load('config.js');
load('crypto.js');
load('source_list.js');

function execute(key, page, filters) {
    page = page || '1';
    var selected;
    try { selected = JSON.parse(filters || '{}') || {}; }
    catch (error) { return Response.error('Bộ lọc tìm kiếm không hợp lệ.'); }
    if (selected.mode === 'browse') return browseFromFilters(selected, page);
    if (['50_100', '100_300'].indexOf(selected.words) >= 0 || selected.sort === 'capnhat') {
        return Response.error('Chọn chế độ Duyệt theo điều kiện để dùng mức số chữ hoặc sắp xếp này.');
    }
    var params = {
        gender: '3',
        imei_ip: '2937357107',
        page: page,
        wd: key
    };
    var wordsMap = { duoi50: '3', tren300: '8' };
    var statusMap = { dangra: '3', hoanthanh: '1' };
    var sortMap = { diem: '2', truyenmoi: '1' };
    if (['duoi50', 'tren300'].indexOf(selected.words) >= 0) params.words = wordsMap[selected.words];
    if (['dangra', 'hoanthanh'].indexOf(selected.status) >= 0) params.update_status = statusMap[selected.status];
    if (['diem', 'truyenmoi'].indexOf(selected.sort) >= 0) params.collation_rule = sortMap[selected.sort];
    signParams(params);
    var response = fetch(API_BC_HOST + '/search/v1/words?' + queryString(params), {
        method: 'GET',
        headers: getApiHeaders('qm-xiaomi_If')
    });
    if (!response || !response.ok) return Response.error('Không thể tìm kiếm truyện.');
    var payload;
    try { payload = readApiData(response); }
    catch (error) { return Response.error(String(error)); }
    var books = payload.books;
    if (!Array.isArray(books)) return Response.error('Danh sách tìm kiếm Qimao không hợp lệ.');
    var data = [];
    books.forEach(function(book) {
        if (book.show_type == 4 || book.show_type == 2) return;
        var description = [book.original_author || book.author || '', book.characters || '', book.original_alias_title || ''];
        description = description.filter(function(value) { return !!value; }).map(function(value) {
            return Html.parse(String(value)).text() + '';
        }).join(' · ');
        data.push({
            name: book.original_title || book.title || '',
            link: BASE_URL + '/shuku/' + book.id + '/',
            cover: book.image_link || '',
            description: description,
            host: BASE_URL
        });
    });
    return Response.success(data, data.length ? String(parseInt(page, 10) + 1) : "");
}

function browseFromFilters(selected, page) {
    var channel = String(selected.channel || '1');
    if (['1', '2', '3', '4'].indexOf(channel) < 0) return Response.error('Kênh duyệt không hợp lệ.');
    var ids = [];
    Object.keys(selected).forEach(function(key) {
        if (key.indexOf('genre_') !== 0 || !Array.isArray(selected[key])) return;
        if ((channel === '4') !== (key === 'genre_short')) return;
        selected[key].forEach(function(id) {
            id = String(id);
            if (/^[1-9]\d*$/.test(id) && ids.indexOf(id) < 0) ids.push(id);
        });
    });
    if (!ids.length) return Response.error('Chọn ít nhất một thể loại/nhãn trong bộ lọc để duyệt truyện.');
    var words = { full: '-99', duoi50: '1', '50_100': '2', '100_300': '3', tren300: '4' };
    var status = { tatca: '-99', dangra: '0', hoanthanh: '1' };
    var sort = { macdinh: '1', diem: '2', capnhat: '3', truyenmoi: '4' };
    if (channel === '4' && ((selected.words && selected.words !== 'full') ||
        (selected.status && selected.status !== 'tatca') || (selected.sort && selected.sort !== 'macdinh'))) {
        return Response.error('Truyện ngắn hỗ trợ chọn nhiều thể loại; để số chữ, trạng thái và sắp xếp ở mặc định.');
    }
    var inputs = ids.map(function(id) {
        if (channel === '4') return 'story|story_rec_list|' + id + '|2';
        return ['catalog', channel, id, '2', words[selected.words] || '-99',
            sort[selected.sort] || '1', status[selected.status] || '-99'].join('|');
    });
    return qimaoList(inputs.length === 1 ? inputs[0] : 'multi|' + JSON.stringify(inputs), page);
}
