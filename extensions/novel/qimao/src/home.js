load('config.js');
load('crypto.js');

function execute() {
    var channel = getHomeGenreFilter();
    var items = [{
        title: 'NOTE - Hướng dẫn cấu hình',
        input: 'qimao_note',
        script: 'gen.js'
    }];
    if (channel === '-1' || channel === '0') {
        appendHonors(items, '1', '男频');
        appendRanks(items, [
            ["必读榜📘", "must_read_list"],
            ["推荐榜🌟", "rec_list"],
            ["大热榜日榜🔥", "hot_list"],
            ["大热榜月榜🌋", "hot_list_month"],
            ["匠心榜⚒️", "craft_list"],
            ["飙升榜🚀", "up_list"],
            ["新书榜日榜🆕", "new_list"],
            ["新书榜月榜🆙", "new_list_month"],
            ["礼物榜🎁", "reward_value_list"],
            ["好评榜👍", "good_comment_list"],
            ["热搜榜日榜🔍", "hot_search_list"],
            ["热搜榜月榜🔎", "hot_search_list_month"],
            ["新完结榜🎬", "end_list_new"],
            ["完结榜全部📚", "end_list_all"],
            ["投票榜日榜🗳️", "ticket_list"],
            ["投票榜月榜📮", "ticket_list_month"],
            ["粉丝榜👥", "reward_user_list"]
        ], '1', '男频');
        if (!items.some(function(item) { return item.input.indexOf('rank|character_list|1|') === 0; })) {
            items.push({ title: '男频 · 角色榜', input: 'rank|character_list|1|0|0', script: 'source.js' });
        }
    }
    if (channel === '-1' || channel === '1') {
        appendHonors(items, '2', '女频');
        appendRanks(items, [
            ["必读榜📗", "must_read_list"],
            ["推荐榜⭐", "rec_list"],
            ["大热榜日榜🌞", "hot_list"],
            ["大热榜月榜🌙", "hot_list_month"],
            ["匠心榜🛠️", "craft_list"],
            ["飙升榜🛸", "up_list"],
            ["新书榜日榜🆒", "new_list"],
            ["新书榜月榜🆓", "new_list_month"],
            ["礼物榜🎀", "reward_value_list"],
            ["好评榜👏", "good_comment_list"],
            ["热搜榜日榜📡", "hot_search_list"],
            ["热搜榜月榜📻", "hot_search_list_month"],
            ["新完结榜🎞️", "end_list_new"],
            ["完结榜全部📖", "end_list_all"],
            ["投票榜日榜🗽", "ticket_list"],
            ["投票榜月榜🗾", "ticket_list_month"],
            ["角色榜月榜🎭", "character_list"],
            ["角色榜年榜🏆", "character_list_year"],
            ["粉丝榜👪", "reward_user_list"]
        ], '2', '女频');
    }
    if (channel === '-1' || channel === '2') {
        appendRanks(items, [
            ["推荐榜💫", "rec_list"],
            ["影视榜🎥", "film_list"],
            ["大热榜日榜🌪️", "hot_list"],
            ["大热榜月榜🌀", "hot_list_month"],
            ["新完结榜📽️", "end_list_new"],
            ["完结榜全部📕", "end_list_all"],
            ["热搜榜日榜🔭", "hot_search_list"],
            ["热搜榜月榜📰", "hot_search_list_month"],
            ["投票榜日榜🗿", "ticket_list"],
            ["投票榜月榜🗺️", "ticket_list_month"],
            ["好评榜💯", "good_comment_list"]
        ], '3', '出版');
    }
    if (channel === '-1' || channel === '3') {
        if (!appendLiveRanks(items, '4', '短篇')) {
            items.push({ title: '短篇 · 推荐榜✨', input: 'story|story_rec_list|0|0', script: 'source.js' });
            items.push({ title: '短篇 · 飙升榜⚡', input: 'story|story_trend_list|0|0', script: 'source.js' });
        }
        items.push({ title: '短篇 · 畅销必读💎', input: 'story-store', script: 'source.js' });
    }
    return Response.success(items);
}

function appendHonors(items, gender, label) {
    [
        ['殿堂作品🏅', 'hall-of-fame'],
        ['原创风云榜🏵️', 'book-original-award'],
        ['七猫宗师&大师作家👑', 'original-author-master']
    ].forEach(function(rank) {
        items.push({ title: label + ' · ' + rank[0], input: 'honor|' + rank[1] + '|' + gender, script: 'source.js' });
    });
}

function appendRanks(items, ranks, gender, label) {
    if (appendLiveRanks(items, gender, label)) return;
    ranks.forEach(function(rank) {
        var type = rank[1];
        var period = '';
        if (/_month$/.test(type) || type === 'end_list_all') {
            type = type.replace(/_month$|_all$/, '');
            period = 'month';
        } else if (type === 'end_list_new') {
            type = 'end_list';
        } else if (type === 'character_list_year') {
            type = 'character_list';
            period = 'year';
        }
        items.push({
            title: label + ' · ' + rank[0],
            input: 'rank|' + type + '|' + gender + '|0|0|' + period,
            script: 'source.js'
        });
    });
}

function appendLiveRanks(items, gender, label) {
    try {
        var story = gender === '4';
        var params = story ? {rank_type:'story_rec_list', category_id:'0', category_type:'0', page_no:'1', book_privacy:'1'}
            : {rank_type:'must_read_list', category_id:'0', category_type:'0', tab_type:gender, imei_ip:'2937357107', book_privacy:'1', read_preference:'0'};
        var data = fetchListData({url: API_BC_HOST + (story ? '/api/v1/story/leader-board?' : '/api/v1/leader-board?') + queryString(signParams(params))});
        if (!Array.isArray(data.rank_list)) return false;
        var ranks = [];
        data.rank_list.forEach(function(rank) {
            if (!rank.title || !/^[a-z_]+$/.test(String(rank.type)) || rank.type === 'secondary-story-store') return;
            var periods = Array.isArray(rank.sub_titles) && rank.sub_titles.length ? rank.sub_titles.slice(0, 2) : [''];
            periods.forEach(function(period, index) {
                var input = story ? 'story|' + rank.type + '|0|0'
                    : 'rank|' + rank.type + '|' + gender + '|0|0|' + (index === 1 ? (rank.type === 'character_list' ? 'year' : 'month') : '');
                ranks.push({title: label + ' · ' + rank.title + (period ? ' · ' + period : ''), input:input, script:'source.js'});
            });
        });
        if (!ranks.length) return false;
        ranks.forEach(function(rank) { items.push(rank); });
        return true;
    } catch (error) { return false; }
}

function getHomeGenreFilter() {
    var value = "";
    try {
        if (typeof CONFIG_GENRE !== "undefined") value = normalizeHomeGenreFilter(CONFIG_GENRE);
    } catch (e) {}
    if (value !== "") return value;

    value = normalizeHomeGenreFilter(getHomeConfigValue("CONFIG_GENRE", ""));
    if (value !== "") return value;

    return "-1";
}

function normalizeHomeGenreFilter(value) {
    if (value === null || typeof value === "undefined") return "";
    var text = String(value).replace(/["']/g, "").replace(/^\s+|\s+$/g, "");
    if (text === "full" || text === "Tất cả") return "-1";
    if (text === "nam" || text === "Truyện nam") return "0";
    if (text === "nữ" || text === "Truyện nữ") return "1";
    if (text === "XB" || text === "Sách xuất bản") return "2";
    if (text === "ngan" || text === "Truyện ngắn") return "3";
    return "";
}

function getHomeConfigValue(key, fallback) {
    try {
        var value = localConfig.getItem(key);
        if (value) return String(value).replace(/^\s+|\s+$/g, "");
    } catch (e) {}
    return fallback || "";
}
