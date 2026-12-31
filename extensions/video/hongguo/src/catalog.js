// Channel 16: ichiwa-hongguo 821c603. Rank cursor/session protocol: hongguo-desktop ebe2494.
load('sign.js');
load('config.js');
function execute(input, page) {
    try {
        input = String(input || '');
        var feed = input === 'recommend', parts = input.split('|');
        var boards = {
            all:['ranklist_hot_sc'],
            playlet:['ranklist_new_rank_sc', 'human_hot_sc', 'ranklist_hot_play_sc',
                'ranklist_hot_search_sc', 'ranklist_must_watch', 'ranklist_followed'],
            comic_series_rank:['ranklist_new_rank_sc', 'comic_series_new_rank', 'comic_series_hot_play'],
            ai_playlet:['ranklist_new_rank_sc', 'ai_playlet_new_rank', 'ai_playlet_hot_play']
        };
        if (!feed && (parts.length !== 2 || !Object.prototype.hasOwnProperty.call(boards, parts[0]) ||
            boards[parts[0]].indexOf(parts[1]) < 0)) throw new Error('Bảng Hongguo không hợp lệ.');
        var kind = feed || parts[0] === 'all' ? '' : parts[0];
        var state = page && page !== '1' ? JSON.parse(page) : {input:input,offset:0,seen:[]};
        if (!state || state.input !== input || !Array.isArray(state.seen) || !/^\d{1,6}$/.test(String(state.offset)) || state.seen.length > 5000) throw new Error('Cursor Hongguo không hợp lệ. Hãy tải lại danh sách.');
        var items = [], seen = {}, data, view;
        state.seen.forEach(function(id) { if (/^\d{1,30}$/.test(String(id))) seen[id] = true; });
        if (feed && !state.cell_id) {
            var response = request('/bookapi/bookmall/tab/v:version/', {tab_type:16,offset:0,client_req_type:3,bottom_tab_type:7,bottom_tab_type_list:'7,0,1,2,3,4'});
            var tabs = (response.data || {}).tab_item || [], tab;
            for (var i=0;i<tabs.length;i++) if (Number(tabs[i].tab_type) === 16) { tab=tabs[i];break; }
            if (!tab) throw new Error('Hongguo chưa trả tab đề xuất 16.');
            collectVideos(tab.cell_data,items,seen);
            var cells = tab.cell_data || [], selected;
            for (i=0;i<cells.length;i++) {
                if (!cells[i].cell_id_str || !cells[i].show_type) continue;
                if (!selected) selected=cells[i];
                if (Array.isArray(cells[i].cell_data) && cells[i].cell_data.length) { selected=cells[i];break; }
            }
            if (!selected || !tab.session_id) return Response.success(items,'');
            state.cell_id=String(selected.cell_id_str);state.show_type=String(selected.show_type);
            state.session_id=String(tab.session_id);state.client_template=String(tab.client_template || '');
        }
        var canAdvance = false, firstPage = Number(state.offset) === 0;
        // A duplicate-only rank page may still point to new items. Bound extra requests.
        for (var attempt=0; attempt<(feed?1:3); attempt++) {
            var query;
            if (feed) {
                if (!/^\d{1,30}$/.test(String(state.cell_id)) || !/^\d+$/.test(String(state.show_type))) throw new Error('Cell đề xuất không hợp lệ.');
                query={cell_id:state.cell_id,offset:state.offset,limit:20,change_type:0,tab_type:16,show_type:state.show_type,client_req_type:2,session_id:state.session_id};
                if (state.client_template) query.client_template=state.client_template;
            } else {
                query={cell_id:'7470092475068071998',tab_type:26,client_req_type:2,client_template:2,screen_width_px:1350,selected_items:parts[0],sub_selected_items:parts[1],offset:state.offset,limit:0,unlimited_selector_change_type:Number(state.offset)>0?2:1};
                if (state.session_id) query.session_id=state.session_id;
                if (state.rank_version) query.rank_version=state.rank_version;
                if (state.seen.length) query.filter_ids=state.seen.join(',');
            }
            data = request('/bookapi/bookmall/cell/change/v:version/',query).data || {};
            view = data.cell_view || {};
            var nestedRows = Array.isArray(view.cell_data), directRows = Array.isArray(data.cell_data);
            if (!nestedRows && !directRows) throw new Error('Hongguo chưa trả danh sách hợp lệ.');
            if (nestedRows) collectVideos(view.cell_data,items,seen,kind);
            if (directRows) collectVideos(data.cell_data,items,seen,kind);
            var nextOffset = data.next_offset !== undefined ? data.next_offset : view.next_offset;
            var more = hongguoHasMore(data.has_more !== undefined ? data.has_more : view.has_more);
            state.seen=Object.keys(seen);
            if (data.session_id || view.session_id) state.session_id=String(data.session_id || view.session_id);
            if (data.rank_version || view.rank_version) state.rank_version=String(data.rank_version || view.rank_version);
            canAdvance = more && /^\d{1,6}$/.test(String(nextOffset)) && Number(nextOffset)>Number(state.offset) && state.seen.length<=5000;
            if (!canAdvance) break;
            state.offset=Number(nextOffset);
            if (items.length || feed) break;
        }
        if (!items.length && firstPage) throw new Error('Hongguo chưa trả phim cho mục này.');
        var next = canAdvance && items.length ? JSON.stringify(state) : '';
        if (!feed && parts[0] !== 'all') {
            var label={playlet:'真人剧',comic_series_rank:'漫剧',ai_playlet:'AI剧'}[parts[0]];
            items.forEach(function(item){item.description=item.description.replace(/^[^·]+/,label+' ');});
        }
        return Response.success(items,next);
    } catch(e) { return Response.error(String(e.message || e)); }
}
