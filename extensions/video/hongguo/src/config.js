var BASE_URL = 'https://hongguoduanju.com';
try { if (typeof DOMAIN !== 'undefined' && DOMAIN) BASE_URL = String(DOMAIN).replace(/\/$/, ''); } catch (e) {}
var API_URL = 'https://api5-normal-sinfonlinec.fqnovel.com/reading';
var HG_IID = '1642030500982648';
var HG_PARAMS = 'device_id=1642030500978552&iid=' + HG_IID + '&device_type=MI%209&aid=1967&app_name=novelapp&channel=72332&device_platform=android&os_version=11&version_code=74032&manifest_version_code=74032&update_version_code=74032';
function request(path, params, timeout, api) {
    var url = (api || API_URL) + path + '?' + HG_PARAMS;
    for (var key in params) url += '&' + key + '=' + encodeURIComponent(String(params[key]));
    var headers = fanqieSignHeaders(url, null);
    headers.Cookie = 'install_id=' + HG_IID;
    var options = {headers: headers};
    if (timeout) options.timeout = timeout;
    var response = fetch(url, options);
    if (!response || !response.ok) {
        var httpError = new Error('Không kết nối được Hongguo (HTTP ' + (response ? response.status : '?') + ').');
        httpError.hgHttpStatus = Number(response && response.status);
        throw httpError;
    }
    var text = response.text();
    if (!text) throw new Error('Hongguo trả về dữ liệu trống.');
    // Preserve 64-bit IDs before JavaScript rounds them.
    text = text.replace(/("(?:series_id|series_id_str|vid|video_id|book_id|group_id)"\s*:\s*)(\d{16,})(?=\s*[,}])/g, '$1"$2"');
    var result = JSON.parse(text);
    if (result.code != null && Number(result.code) !== 0) {
        var error = new Error('Hongguo: ' + String(result.message || result.code));
        error.hgTerminal = true;
        throw error;
    }
    return result;
}

function seriesId(url) {
    var match = /\/player\/(\d+)/.exec(normalizeUrl(url));
    if (!match) throw new Error('Liên kết Hongguo không hợp lệ.');
    return match[1];
}
function normalizeUrl(url) {
    var input = String(url || '');
    var detail = /^(?:https?:\/\/(?:www\.)?hongguoduanju\.com)?\/detail\?([^#]+)(?:#.*)?$/.exec(input);
    if (detail) {
        var id = /(?:^|&)series_id=(\d+)(?:&|$)/.exec(detail[1]);
        if (id) return BASE_URL + '/player/' + id[1] + '/';
    }
    var match = /^(?:https?:\/\/(?:www\.)?hongguoduanju\.com)?(\/player\/\d+(?:\/(?:\d+|v1_[A-Za-z0-9_-]{8,128}))?\/?(?:[?#].*)?)$/.exec(input);
    if (!match) throw new Error('Liên kết Hongguo không hợp lệ.');
    return BASE_URL + match[1];
}
function getDetail(url) {
    var id = seriesId(url), data;
    try {
        var json = request('/bookapi/video_tab/video_detail/v:version/', {video_series_id: id, vs_id_type: 1});
        data = json.data && json.data.video_data;
    } catch (e) {
        if (String(e.message || e).indexOf('BOOK_FULLLY_REMOVE') < 0) throw e;
        var response = fetch(BASE_URL + '/detail?series_id=' + id);
        if (!response || !response.ok) throw e;
        var state = parseRouterData(String(response.text()));
        var page = (state.loaderData || {}).detail_page || {};
        var detail = page.seriesDetail || {};
        if (page.isSuccess === false || String(detail.series_id) !== id || !detail.series_name || !Array.isArray(detail.vid_list)) throw e;
        var seen = {};
        var episodes = detail.vid_list.filter(function(vid) {
            if (typeof vid !== 'string' || !/^(?:\d+|v1_[A-Za-z0-9_-]{8,128})$/.test(vid) || seen[vid]) return false;
            seen[vid] = true; return true;
        });
        if (!episodes.length || episodes.length !== detail.vid_list.length) throw e;
        data = {series_title: detail.series_name, series_cover: detail.series_cover || '', series_intro: detail.series_intro || '',
            episode_cnt: detail.episode_cnt, has_more: detail.has_more,
            series_status: (detail.series_episode_info || {}).series_status,
            series_group_id: (detail.season_info || {}).series_group_id,
            video_list: episodes.map(function(vid, i) { return {vid: vid, vid_index: i + 1}; })};
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length) throw new Error('Không lấy được thông tin phim Hongguo.');
    var returnedId = data.series_id_str || data.series_id;
    if (returnedId != null && String(returnedId) !== id) throw new Error('Hongguo trả thông tin của phim khác.');
    return data;
}

function hongguoCover(value) {
    var url = String(value || '').trim().replace(/^\/\//, 'https://');
    // Public compatible rendition for the verified novel-pic HEIC template.
    var heic = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:fqnovelpic\.com|byteimg\.com)\/novel-pic\/([a-z0-9_-]+)~[a-z0-9_:-]+\.heic(?:[?#].*)?$/i.exec(url);
    if (heic) return 'https://p3-novel.byteimg.com/novel-pic/' + heic[1] + '~tplv-shrink:640:0.image';
    return url;
}

function hongguoCacheCard(id, title, cover, intro) {
    title = typeof title === 'string' ? title.trim() : '';
    if (!/^\d{1,30}$/.test(id) || !title) return;
    try {
        cacheStorage.setItem('hg-card-v1|' + BASE_URL + '|' + id, JSON.stringify({
            time:Date.now(), title:title.slice(0, 512),
            cover:/^https?:\/\//i.test(cover) && cover.length <= 2500 ? cover : '',
            intro:typeof intro === 'string' ? intro.trim().slice(0, 4000) : ''
        }));
    } catch (e) {}
}

function hongguoDisplayMetadata(video) {
    var parts = [];
    var scores = [video.score, video.series_score, video.final_score_v2, video.final_score];
    for (var index = 0; index < scores.length; index++) {
        var score = String(scores[index] || '').trim();
        if (/^\d+(?:\.\d+)?$/.test(score) && Number(score) > 0 && Number(score) <= 10) {
            parts.push('评分 ' + score);
            break;
        }
    }
    var heat = video.heat_text || video.hot_text;
    if (typeof heat === 'string' && heat.trim()) {
        heat = heat.trim().slice(0, 40);
        parts.push(/^热度/.test(heat) ? heat : '热度 ' + heat);
    }
    var cast = video.cast || video.celebrities || video.celebrity_list || video.actors;
    var names = [];
    if (Array.isArray(cast)) {
        for (var i = 0; i < cast.length && names.length < 3; i++) {
            var actor = cast[i];
            var name = typeof actor === 'string' ? actor : actor && (actor.name || actor.nickname || actor.celebrity_name || actor.star_name);
            if (typeof name !== 'string') continue;
            name = name.trim().slice(0, 40);
            if (name && names.indexOf(name) < 0) names.push(name);
        }
    }
    if (names.length) parts.push(names.join('、'));
    return parts;
}

function hongguoContentKind(video) {
    if (String(video.video_category_type || '').toLowerCase() === 'ai_video' || Number(video.ai_usage_type) > 0 ||
        (typeof video.ai_logo_image_url === 'string' && video.ai_logo_image_url.trim())) return 'ai_playlet';
    if (Number(video.content_type) === 1004) return 'comic_series_rank';
    if (Number(video.content_type) === 1) return 'playlet';
    return '';
}

function videoItem(video) {
    var id = String(video.series_id_str || video.series_id), vid = String(video.vid || '');
    var validEpisode = /^(?:\d{1,30}|v1_[A-Za-z0-9_-]{8,128})$/;
    if (!validEpisode.test(vid)) vid = String(video.first_vid || '');
    var type = Number(video.content_type);
    var label = hongguoContentKind(video) === 'ai_playlet' ? 'AI剧' :
        type === 1004 ? '漫剧' : type === 5 ? '电影' : type === 6 ? '电视剧' : '短剧';
    var title = String(video.series_title || video.title || '');
    var cover = hongguoCover(video.series_cover || video.cover);
    hongguoCacheCard(id, title, cover, video.series_intro || video.intro);
    var episodeCount = hongguoEpisodeCount(video.episode_cnt);
    return {
        name: title,
        link: validEpisode.test(vid) ? BASE_URL + '/player/' + id + '/' + vid : BASE_URL + '/detail?series_id=' + id,
        cover: cover,
        description: [label].concat(episodeCount ? [episodeCount + '集'] : [], hongguoDisplayMetadata(video)).join(' · '),
        host: BASE_URL
    };
}
function collectVideos(node, out, seen, kind) {
    if (!node || typeof node !== 'object') return;
    var video=node;
    // Current search cards put metadata in video_detail while keeping identity outside.
    if(node.video_detail&&typeof node.video_detail==='object'){
        video={};var key;
        for(key in node)if(key!=='video_detail')video[key]=node[key];
        for(key in node.video_detail)if(node.video_detail[key]!==null&&node.video_detail[key]!==undefined&&node.video_detail[key]!=='')video[key]=node.video_detail[key];
    }
    if (/^\d{1,30}$/.test(String(video.series_id_str || video.series_id || '')) && (video.title || video.series_title)) {
        var id = String(video.series_id_str || video.series_id);
        if (!seen[id] && (!kind || hongguoContentKind(video) === kind)) {
            if (!video.vid && !video.first_vid && Array.isArray(video.video_list) && video.video_list.length) video.first_vid = video.video_list[0].vid;
            seen[id] = true; out.push(videoItem(video));
        }
        return;
    }
    if (Array.isArray(node)) {
        node.forEach(function(value) { collectVideos(value, out, seen, kind); });
    } else {
        for (var key in node) collectVideos(node[key], out, seen, kind);
    }
}


function parseRouterData(html) {
    var match = /\b_ROUTER_DATA\s*=\s*\{/.exec(String(html));
    if (!match) return {};
    var start = match.index + match[0].length - 1;
    var depth = 0, quoted = false, escaped = false;
    for (var i = start; i < html.length; i++) {
        var ch = html.charAt(i);
        if (quoted) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') quoted = false;
        } else if (ch === '"') quoted = true;
        else if (ch === '{') depth++;
        else if (ch === '}' && --depth === 0) return JSON.parse(html.substring(start, i + 1));
    }
    return {};
}

function hongguoHasMore(value) { return value === true || value === 1 || value === '1' || value === 'true'; }

function hongguoEpisodeCount(value) {
    var count = /^[0-9]+$/.test(String(value)) ? Number(value) : 0;
    return count > 0 && count <= 9007199254740991 ? count : 0;
}
