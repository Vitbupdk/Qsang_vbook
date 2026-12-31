load('sign.js');
load('config.js');
load('crypto.js');
load('comment_sign.js');
load('comment_api.js');

function execute(input, next) {
    try {
        var raw = String(input || ''), context = raw.charAt(0) === '{' ? JSON.parse(raw) : {series:raw};
        var id = String(context.series || ''), parent = String(context.parent || '');
        if (!/^\d{1,30}$/.test(id) || (parent && !/^\d{1,30}$/.test(parent))) return Response.error('链接无效。');
        var state = next ? JSON.parse(next) : {mode:'native',cursor:parent ? '0' : '',seen:[]};
        if (next && (state.id !== id || state.parent !== parent || typeof state.cursor !== 'string' ||
            !Array.isArray(state.seen) || state.seen.length > 60 ||
            (state.mode !== 'native' && (state.mode !== 'reading' || parent)))) {
            return Response.error('评论分页参数无效。');
        }
        var data;
        if (state.mode === 'native') {
            try {
                data = parent ? hongguoSeriesReplies(id, parent, state.cursor, 10) :
                    hongguoNativeComments('comment', id, {group_id:id,group_type:1,comment_type:2,comment_source:1,
                        server_channel:33,count:20,cursor:state.cursor,sort:1,business_param:{book_id:id},aid:8662,compliance_status:0});
                if (!parent && !Array.isArray(data.data_list)) throw new Error('Danh sách bình luận không hợp lệ.');
            } catch (error) {
                if (next || parent) throw error;
                state.mode = 'reading';
            }
        }
        var rows, after = '', canContinue;
        if (state.mode === 'reading') {
            data = request('/ugc/novel_comment/book/v:version/', {book_id:id,group_id:id,offset:state.cursor || '0',count:20,sort:1}, 5000).data || {};
            if (!Array.isArray(data.comment)) throw new Error('Không tải được danh sách bình luận.');
            rows = data.comment;
            var offset = String(data.next_offset == null ? '' : data.next_offset);
            if (/^\d+$/.test(offset) && Number(offset) > Number(state.cursor || '0')) after = offset;
            canContinue = hongguoHasMore(data.has_more);
        } else {
            rows = parent ? data.reply_list : data.data_list;
            var info = (parent ? data.comment_list_info : data.common_list_info) || {};
            if (typeof info.cursor === 'string') after = info.cursor;
            else if (info.cursor && typeof info.cursor === 'object') after = JSON.stringify(info.cursor);
            canContinue = hongguoHasMore(info.has_more);
        }
        var seen = state.seen.slice(), items = [];
        rows.forEach(function(row) {
            var entry = state.mode === 'reading' ? row : row && (parent ? row.reply || row : row.comment);
            var item = hongguoSeriesComment(entry, id, parent, state.mode === 'native');
            if (!item || seen.indexOf(item.id) >= 0) return;
            seen.push(item.id);
            items.push(item);
        });
        if (!parent && !next) {
            items.slice(0, 3).forEach(function(item) {
                if (!item.reply) return;
                try {
                    var preview = hongguoSeriesReplies(id, item.id, '0', 2);
                    var replies = preview.reply_list.slice(0, 2).map(function(row) {
                        return hongguoSeriesComment(row && (row.reply || row), id, item.id, true);
                    }).filter(Boolean);
                    if (replies.length) item.replies = replies;
                } catch (e) {
                    // Keep the paged source available if the preview request fails.
                }
            });
        }
        var token = canContinue && after && after !== state.cursor && after.length <= 4096 ?
            JSON.stringify({id:id,parent:parent,mode:state.mode,cursor:after,seen:seen.slice(-60)}) : '';
        return Response.success(items, token);
    } catch (e) { return Response.error(String(e.message || e)); }
}

function hongguoSeriesReplies(id, parent, cursor, count) {
    var data = hongguoNativeComments('reply', parent, {group_id:id,group_type:1,comment_type:2,
        comment_source:504,server_channel:18,comment_id:parent,count:count,cursor:cursor,
        business_param:{book_id:id,need_count:true},aid:8662,compliance_status:0});
    if (!Array.isArray(data.reply_list)) throw new Error('Danh sách phản hồi không hợp lệ.');
    if (data.comment && data.comment.comment_id && String(data.comment.comment_id) !== parent) {
        throw new Error('Hongguo chưa trả đúng nhóm phản hồi.');
    }
    return data;
}

function hongguoSeriesComment(entry, id, parent, nativeSource) {
    if (!entry) return null;
    var common = entry.common || entry.Common || entry;
    var group = String(common.group_id || '');
    if ((group && group !== id) ||
        (common.status != null && Number(common.status) !== 1)) return null;
    var itemId = String(entry.comment_id || entry.reply_id || common.comment_id || '');
    if (!/^\d{1,30}$/.test(itemId)) return null;
    var content = common.content;
    var text = String(content && typeof content === 'object' ? content.text || '' :
        common.text || content || common.comment_text || common.comment_content || '').trim();
    if (!text) return null;
    var user = common.user_info || entry.user_info || {};
    user = user.base_info || user;
    var avatar = user.user_avatar || user.avatar || '';
    if (avatar && typeof avatar === 'object') avatar = (avatar.url_list || [])[0] || avatar.url || '';
    var stat = entry.stat || {}, expanded = (entry.expand || {}).common_stat || {};
    var likes = Number(stat.digg_count || expanded.digg_count || entry.digg_count) || 0;
    var description = [];
    var time = Number(common.create_timestamp || entry.create_timestamp);
    var date = new Date(time < 100000000000 ? time * 1000 : time);
    if (time > 0 && !isNaN(date.getTime())) description.push(date.toISOString().slice(0, 10));
    if (likes > 0) description.push(String(likes) + ' 赞');
    var item = {id:itemId,name:String(user.user_name || user.name || '匿名'),
        avatar:/^https?:\/\//i.test(String(avatar)) ? String(avatar) : '',
        content:text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\r\n|\r|\n/g,'<br>'),
        description:description.join(' · ')};
    var replies = Number(stat.reply_count || expanded.reply_count || entry.reply_count) || 0;
    if (!parent && nativeSource && replies > 0) {
        item.reply_count = replies;
        item.reply = {input:JSON.stringify({series:id,parent:itemId}),script:'series_comments.js'};
    }
    return item;
}
