// The source uses POST cursors. VBook expects one complete JSON array for inline comments.
function hongguoTranslatedDanmaku(rows, provider, duration) {
    var batch = provider === 'vp' ? 24 : rows.length;
    var deadline = Date.now() + 8000, parts = [];
    for (var start = 0; start < rows.length; start += batch) {
        var page = rows.slice(start, start + batch);
        var cues = page.map(function(item) {
            return {from:item.time,to:Math.min(item.time+5,duration),content:item.text};
        });
        var translated = translateHongguoDanmaku(cues, provider, deadline);
        if (!Array.isArray(translated) || translated.length !== page.length) throw new Error('Bản dịch không khớp số dòng danmaku.');
        for (var i = 0; i < page.length; i++) {
            var text = String(translated[i] && translated[i].content || '').trim();
            if (!text) throw new Error('Nguồn dịch trả dòng danmaku rỗng.');
            var row = page[i];
            page[i] = {time:row.time,text:text,color:row.color,mode:row.mode};
        }
        parts.push(JSON.stringify(page).slice(1,-1));
    }
    return '[' + parts.join(',') + ']';
}

function hongguoDanmakuSources(series, episode, duration, preferred) {
    try {
        var allSources = typeof DANMAKU_LOAD !== 'undefined' && String(DANMAKU_LOAD) === 'Tất cả nguồn';
        var timed = getHongguoDanmaku(series, episode, duration, allSources ? 15000 : 2500);
        if (!timed.length) return [];
        var sources = [{provider:'',type:'json',label:'Danmaku · Gốc',data:JSON.stringify(timed)}];
        var providers = [['vp','QT VietPhrase'],['google','Google'],['bing','Bing']];
        if (!allSources) {
            // The player can only switch to sources returned by track.js.
            providers = providers.filter(function(p) { return p[0] === 'vp' || p[0] === preferred; });
        }
        providers.forEach(function(provider) {
            try {
                // Online translators are bounded to avoid holding playback for thousands of requests.
                var rows = timed, limit = 80;
                if (provider[0] !== 'vp' && timed.length > limit) {
                    rows = [];
                    for (var i = 0; i < limit; i++) rows.push(timed[Math.floor(i * (timed.length - 1) / (limit - 1))]);
                }
                var label = provider[0] === 'vp' ? 'Dịch Việt · QT VietPhrase' : 'Danmaku · Việt (' + provider[1] + ')';
                sources.push({provider:provider[0],type:'json',label:label +
                    (rows.length < timed.length ? ' · rút gọn' : ''),data:hongguoTranslatedDanmaku(rows, provider[0], duration)});
            } catch (error) {
                console.log('Hongguo: chưa có nguồn danmaku ' + provider[1] + '. ' + String(error.message || error));
            }
        });
        if (preferred) {
            var chosen = sources.filter(function(source) { return source.provider === preferred; })[0] ||
                sources.filter(function(source) { return source.provider === 'vp'; })[0] ||
                sources.filter(function(source) { return source.provider; })[0];
            // A Vietnamese preference must never silently select Chinese after translation failure.
            if (!chosen) throw new Error('Không có bản dịch danmaku; không tự chuyển về bản gốc.');
            sources = [chosen].concat(sources.filter(function(source) { return source !== chosen; }));
        }
        return sources.map(function(source) { return {type:source.type,label:source.label,data:source.data}; });
    } catch (error) {
        console.log('Hongguo: bỏ qua danmaku, tiếp tục phát video. ' + String(error.message || error));
    }
    return [];
}
