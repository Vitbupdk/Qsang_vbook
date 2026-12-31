load('sign.js');
load('config.js');
function execute(input, page) {
    try {
        var parts = String(input).split('|');
        var number = Math.max(1, parseInt(page, 10) || 1);
        var json = request('/bookapi/bookmall/cell/change/v1/', {
            change_type: 1, offset: (number - 1) * 12, limit: 12, book_type: 0, client_req_type: 1,
            list_type: 'daily', gender_list_type: 1, genre_type: 0, rank_sub_info_id: parts[1],
            rank_sub_info_type: 0, rank_list_style_type: 0, web_page_key: 'common-rank-list-v1',
            web_page_version_code: 1, support_gender_list: true, cell_id: '7098235271900037133',
            tab_type: 2, genre_tab: parts[1], algo_type: parts[0]
        });
        var items = [];
        collectVideos(json.data, items, {});
        // The ranking response is a complete list; subsequent offsets overlap it.
        return Response.success(items, '');
    } catch (e) { return Response.error(String(e.message || e)); }
}
