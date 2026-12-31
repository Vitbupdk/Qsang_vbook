// Timed comment protocol from hongguo-drama/src/native/danmaku.js (GPL-3.0).
// Uses an extension-owned anonymous identity; no account cookies or write operations.
function hongguoCommentQuery(now) {
    function identity(key) {
        var value = String(localStorage.getItem(key) || '');
        if (!/^[1-9][0-9]{18}$/.test(value)) {
            value = String(1 + Math.floor(Math.random() * 8));
            for (var i = 0; i < 18; i++) value += Math.floor(Math.random() * 10);
            localStorage.setItem(key, value);
        }
        return value;
    }
    function encode(value) {
        return encodeURIComponent(String(value)).replace(/[!'()*]/g, function(c) {
            return '%' + c.charCodeAt(0).toString(16).toUpperCase();
        }).replace(/%20/g, '+');
    }
    var params = {aid:'8662',app_name:'novelread',version_code:'73532',version_name:'7.3.5.32',
        manifest_version_code:'73532',update_version_code:'73532',channel:'update_64',device_platform:'android',
        os:'android',ssmix:'a',device_type:'25053RT47C',device_brand:'Redmi',language:'zh',os_api:'36',
        os_version:'16',resolution:'1280*2772',dpi:'520',ac:'wifi',device_id:identity('hg_dm_device'),
        iid:identity('hg_dm_install'),_rticket:String(now)};
    return Object.keys(params).sort().map(function(key) { return encode(key) + '=' + encode(params[key]); }).join('&');
}
function hongguoNativeComments(kind, id, body, timeoutMs) {
    if ((kind !== 'comment' && kind !== 'reply') || !/^\d{1,30}$/.test(id)) throw new Error('ID bình luận Hongguo không hợp lệ.');
    var now = Date.now(), timestamp = Math.floor(now / 1000);
    var endpoint = 'https://api5-normal-sinfonlineb.fqnovel.com/novel/commentapi/' + kind + '/list/' + id + '/v1/?' + hongguoCommentQuery(now);
    // The runtime accepts the empty-body signature for this JSON transport.
    var headers = HG_sign(endpoint, {timestamp:timestamp});
    headers['X-SS-Req-Ticket'] = String(timestamp * 1000);
    headers['X-SS-STUB'] = '';
    headers['User-Agent'] = 'com.phoenix.read/73532 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['X-XS-From-Web'] = '0';
    headers['Sdk-Version'] = '2';
    headers['Comment-Source'] = String(body.comment_source);
    headers['Server-Channel'] = String(body.server_channel);
    var response = fetch(endpoint, {method:'POST',headers:headers,timeout:timeoutMs || 5000,body:JSON.stringify(body)});
    if (!response || !response.ok) throw new Error('Không tải được bình luận Hongguo (HTTP ' + (response ? response.status : '?') + ').');
    var payload = JSON.parse(String(response.text()).replace(/("(?:group_id|comment_id|reply_id|user_id)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"'));
    if (Number(payload.code) !== 0 || !payload.data) throw new Error('Hongguo chưa trả dữ liệu bình luận.');
    return payload.data;
}

function hongguoDanmakuPage(payload, episode, duration) {
    var data = payload && payload.data || {}, info = data.common_list_info || {}, next = null, items = [];
    var more = info.has_more;
    var ended = more === false || more === 0 || /^(0|false|no)$/i.test(String(more));
    var extra = (data.extra || {}).next_query_danmaku_list_time;
    if (extra !== null && extra !== undefined && isFinite(Number(extra))) next = Number(extra);
    var cursor = info.cursor;
    var rawCursor = typeof cursor === 'string' ? cursor :
        cursor && typeof cursor === 'object' ? JSON.stringify(cursor) : '';
    if (typeof cursor === 'string') { try { cursor = JSON.parse(cursor); } catch (e) { cursor = null; } }
    if (!(next > 0)) next = null;
    var end = cursor && Number(cursor.end_offset_time);
    (Array.isArray(data.data_list) ? data.data_list : []).forEach(function(row) {
        var comment = row && row.comment || {}, common = comment.common || {}, content = common.content || {}, expand = comment.expand || {};
        if ((common.group_id && String(common.group_id) !== episode) || String(common.status) !== '1') return;
        var rawTime = expand.offset_time;
        if (rawTime === undefined || rawTime === null) rawTime = comment.offset_time;
        if (rawTime === undefined || rawTime === null || rawTime === '') return;
        var time = Number(rawTime) / 1000;
        var text = String(content.text || '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!text || text.length > 200 || !isFinite(time) || time < 0 || time > duration) return;
        var color, mode = 'scroll';
        [content,common,expand,comment].some(function(holder) {
            return ['color','font_color','text_color','col'].some(function(key) {
                if (holder[key] === undefined || holder[key] === null) return false;
                color = holder[key]; return true;
            });
        });
        if (typeof color === 'number' && color >= 0 && color <= 16777215) color = '#' + ('000000' + Math.floor(color).toString(16)).slice(-6);
        color = String(color || '#FFFFFF');
        if (/^[0-9a-f]{6}$/i.test(color)) color = '#' + color;
        if (!/^#[0-9a-f]{6}$/i.test(color)) color = '#FFFFFF';
        [row,comment,expand].some(function(holder) {
            return ['mode','danmaku_type','position','fix_type','danmaku_position'].some(function(key) {
                var value = String(holder[key] || '').toLowerCase();
                if (/^(top|2|5)$/.test(value)) { mode = 'top'; return true; }
                if (/^(bottom|3|4)$/.test(value)) { mode = 'bottom'; return true; }
                return false;
            });
        });
        var item = {time:time,text:text,color:color.toUpperCase(),mode:mode};
        if (comment.comment_id !== undefined && comment.comment_id !== null) item.id = String(comment.comment_id);
        items.push(item);
    });
    return {items:items,next:next,end:end > 0 ? end : null,cursor:rawCursor,ended:ended};
}
function getHongguoDanmaku(series, episode, duration, budgetMs) {
    if (!/^\d{1,30}$/.test(episode) || !/^\d{1,30}$/.test(series)) return [];
    var result = [], seen = {}, start = 0, cursor = '', windowPages = 0, deadline = Date.now() + (budgetMs || 15000);
    for (var page = 0; page < 40 && result.length < 3000 && Date.now() < deadline; page++) {
        try {
            var data = hongguoNativeComments('comment', episode, {comment_source:601,server_channel:1000,
                group_id:episode,group_type:30,comment_type:20,sort:1,count:90,cursor:cursor,aid:8662,compliance_status:0,
                business_param:{book_id:series,start_offset_time:start,playlet_item_duration:Math.round(duration*1000),need_danmaku_guide_type:[1,3,4,2]}}, Math.max(1, Math.min(5000, deadline - Date.now())));
            if (!Array.isArray(data.data_list)) throw new Error('Hongguo không trả danh sách danmaku.');
            var parsed = hongguoDanmakuPage({data:data}, episode, duration);
            data = null;
            parsed.items.forEach(function(item) {
                var key = item.id ? 'id:' + item.id : 'line:' + item.time.toFixed(3) + '|' + item.text;
                if (seen[key] || result.length >= 3000) return;
                seen[key] = true;
                delete item.id;
                result.push(item);
            });
            if (parsed.ended && !(parsed.next > start)) break;
            windowPages++;
            var next = parsed.next;
            if (!(next > start)) {
                if (parsed.cursor && parsed.cursor !== cursor && windowPages < 3 && !(parsed.end > start)) {
                    cursor = parsed.cursor;
                    continue;
                }
                next = parsed.end > start ? parsed.end : (parsed.cursor ? start + 30000 : null);
            }
            if (!(next > start) || next >= duration * 1000) break;
            start = next;
            cursor = '';
            windowPages = 0;
        } catch (e) {
            if (!result.length) throw e;
            console.log('Hongguo chỉ tải được một phần danmaku. ' + String(e.message || e));
            break;
        }
    }
    result.sort(function(a,b) { return a.time-b.time; });
    return result;
}
