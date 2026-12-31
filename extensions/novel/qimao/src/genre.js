load('config.js');
load('crypto.js');

function execute() {
    var channel = getGenreFilter();
    var genres = [
        { title: "男-历史", input: "0-56-a", script: "source.js" },
        { title: "男-穿越历史", input: "0-56-57", script: "source.js" },
        { title: "男-架空历史", input: "0-56-58", script: "source.js" },
        { title: "男-历史传记", input: "0-56-59", script: "source.js" },
        { title: "男-军事", input: "0-60-a", script: "source.js" },
        { title: "男-现代军事", input: "0-60-61", script: "source.js" },
        { title: "男-抗战烽火", input: "0-60-62", script: "source.js" },
        { title: "男-谍战特工", input: "0-60-63", script: "source.js" },
        { title: "男-战争幻想", input: "0-60-227", script: "source.js" },
        { title: "男-科幻", input: "0-64-a", script: "source.js" },
        { title: "男-星际机甲", input: "0-64-65", script: "source.js" },
        { title: "男-末世危机", input: "0-64-66", script: "source.js" },
        { title: "男-未来幻想", input: "0-64-67", script: "source.js" },
        { title: "男-游戏", input: "0-75-a", script: "source.js" },
        { title: "男-电子竞技", input: "0-75-78", script: "source.js" },
        { title: "男-虚拟网游", input: "0-75-232", script: "source.js" },
        { title: "男-游戏异界", input: "0-75-233", script: "source.js" },
        { title: "男-玄幻奇幻", input: "0-202-a", script: "source.js" },
        { title: "男-东方玄幻", input: "0-202-37", script: "source.js" },
        { title: "男-异界大陆", input: "0-202-39", script: "source.js" },
        { title: "男-西方奇幻", input: "0-202-41", script: "source.js" },
        { title: "男-诸天万界", input: "0-202-217", script: "source.js" },
        { title: "男-王朝争霸", input: "0-202-218", script: "source.js" },
        { title: "男-都市人生", input: "0-203-a", script: "source.js" },
        { title: "男-明星娱乐", input: "0-203-46", script: "source.js" },
        { title: "男-乡村生活", input: "0-203-48", script: "source.js" },
        { title: "男-异术超能", input: "0-203-219", script: "source.js" },
        { title: "男-都市高手", input: "0-203-220", script: "source.js" },
        { title: "男-商战职场", input: "0-203-221", script: "source.js" },
        { title: "男-热血校园", input: "0-203-222", script: "source.js" },
        { title: "男-现实百态", input: "0-203-223", script: "source.js" },
        { title: "男-都市修仙", input: "0-203-224", script: "source.js" },
        { title: "男-灵气复苏", input: "0-203-314", script: "source.js" },
        { title: "男-官场", input: "0-203-315", script: "source.js" },
        { title: "男-奇闻异事", input: "0-204-a", script: "source.js" },
        { title: "男-神秘怪谈", input: "0-204-73", script: "source.js" },
        { title: "男-侦探推理", input: "0-204-228", script: "source.js" },
        { title: "男-惊心动魄", input: "0-204-229", script: "source.js" },
        { title: "男-寻宝探险", input: "0-204-230", script: "source.js" },
        { title: "男-奇门秘术", input: "0-204-231", script: "source.js" },
        { title: "男-武侠仙侠", input: "0-205-a", script: "source.js" },
        { title: "男-上古洪荒", input: "0-205-38", script: "source.js" },
        { title: "男-古典仙侠", input: "0-205-52", script: "source.js" },
        { title: "男-传统武侠", input: "0-205-54", script: "source.js" },
        { title: "男-幻想修真", input: "0-205-225", script: "source.js" },
        { title: "男-国术无双", input: "0-205-226", script: "source.js" },
        { title: "男-武侠幻想", input: "0-205-237", script: "source.js" },
        { title: "男-体育", input: "0-206-a", script: "source.js" },
        { title: "男-其他竞技", input: "0-206-234", script: "source.js" },
        { title: "男-篮球风云", input: "0-206-235", script: "source.js" },
        { title: "男-足球天下", input: "0-206-236", script: "source.js" },
        { title: "男-N次元", input: "0-207-a", script: "source.js" },
        { title: "男-原生幻想", input: "0-207-238", script: "source.js" },
        { title: "男-衍生同人", input: "0-207-239", script: "source.js" },
        { title: "男-轻小说", input: "0-207-310", script: "source.js" },
        { title: "女-现代言情", input: "1-1-a", script: "source.js" },
        { title: "女-总裁豪门", input: "1-1-8", script: "source.js" },
        { title: "女-职场情缘", input: "1-1-11", script: "source.js" },
        { title: "女-民国旧影", input: "1-1-12", script: "source.js" },
        { title: "女-娱乐明星", input: "1-1-13", script: "source.js" },
        { title: "女-现实生活", input: "1-1-274", script: "source.js" },
        { title: "女-青春校园", input: "1-1-275", script: "source.js" },
        { title: "女-年代重生", input: "1-1-278", script: "source.js" },
        { title: "女-都市奇幻", input: "1-1-279", script: "source.js" },
        { title: "女-现代悬疑", input: "1-1-312", script: "source.js" },
        { title: "女-古代言情", input: "1-2-a", script: "source.js" },
        { title: "女-种田经商", input: "1-2-16", script: "source.js" },
        { title: "女-宫闱宅斗", input: "1-2-209", script: "source.js" },
        { title: "女-古代情缘", input: "1-2-216", script: "source.js" },
        { title: "女-权谋天下", input: "1-2-280", script: "source.js" },
        { title: "女-武侠江湖", input: "1-2-281", script: "source.js" },
        { title: "女-远古大陆", input: "1-2-282", script: "source.js" },
        { title: "女-古代悬疑", input: "1-2-311", script: "source.js" },
        { title: "女-幻想言情", input: "1-4-a", script: "source.js" },
        { title: "女-玄幻仙侠", input: "1-4-21", script: "source.js" },
        { title: "女-未来科幻", input: "1-4-22", script: "source.js" },
        { title: "女-无限快穿", input: "1-4-283", script: "source.js" },
        { title: "女-末世求生", input: "1-4-284", script: "source.js" },
        { title: "女-异世幻想", input: "1-4-285", script: "source.js" },
        { title: "女-游戏竞技", input: "1-200-a", script: "source.js" },
        { title: "女-衍生言情", input: "1-277-a", script: "source.js" },
        { title: "女-次元衍生", input: "1-277-286", script: "source.js" },
        { title: "女-经典衍生", input: "1-277-287", script: "source.js" },
        { title: "文学艺术", input: "2-240-a", script: "source.js" },
        { title: "人物传记", input: "2-240-247", script: "source.js" },
        { title: "散文随笔", input: "2-240-248", script: "source.js" },
        { title: "诗词歌赋", input: "2-240-267", script: "source.js" },
        { title: "评论研究", input: "2-240-268", script: "source.js" },
        { title: "人文社科", input: "2-241-a", script: "source.js" },
        { title: "历史文化", input: "2-241-250", script: "source.js" },
        { title: "心理读物", input: "2-241-272", script: "source.js" },
        { title: "科普读物", input: "2-241-273", script: "source.js" },
        { title: "战争军事", input: "2-241-292", script: "source.js" },
        { title: "思想政治", input: "2-241-293", script: "source.js" },
        { title: "艺术生活", input: "2-241-294", script: "source.js" },
        { title: "健康养生", input: "2-241-295", script: "source.js" },
        { title: "经管励志", input: "2-242-a", script: "source.js" },
        { title: "成功有道", input: "2-242-296", script: "source.js" },
        { title: "励志鸡汤", input: "2-242-297", script: "source.js" },
        { title: "理财经济", input: "2-242-298", script: "source.js" },
        { title: "企业管理", input: "2-242-299", script: "source.js" },
        { title: "经典文学", input: "2-243-a", script: "source.js" },
        { title: "中国文学", input: "2-243-255", script: "source.js" },
        { title: "外国文学", input: "2-243-256", script: "source.js" },
        { title: "出版小说", input: "2-257-a", script: "source.js" },
        { title: "古代言情", input: "2-257-259", script: "source.js" },
        { title: "现代言情", input: "2-257-260", script: "source.js" },
        { title: "科幻未来", input: "2-257-261", script: "source.js" },
        { title: "悬疑推理", input: "2-257-262", script: "source.js" },
        { title: "历史小说", input: "2-257-264", script: "source.js" },
        { title: "青春文学", input: "2-257-265", script: "source.js" },
        { title: "现实小说", input: "2-257-266", script: "source.js" },
        { title: "仙侠奇缘", input: "2-257-276", script: "source.js" },
        { title: "仙侠玄幻", input: "2-257-288", script: "source.js" },
        { title: "武侠小说", input: "2-257-289", script: "source.js" },
        { title: "现代军旅", input: "2-257-290", script: "source.js" },
        { title: "革命战争", input: "2-257-291", script: "source.js" },
        { title: "少儿教育", input: "2-258-a", script: "source.js" },
        { title: "少儿读物", input: "2-258-269", script: "source.js" },
        { title: "亲子教育", input: "2-258-270", script: "source.js" },
        { title: "男-现实题材", input: "0-306-a", script: "source.js" },
        { title: "男-现实百态", input: "0-306-308", script: "source.js" },
        { title: "女-现实主义", input: "1-307-a", script: "source.js" },
        { title: "女-现实故事", input: "1-307-309", script: "source.js" },

    ];
    if (channel === '-1' || channel === '0') appendDynamicGenres(genres, '1', '男-');
    if (channel === '-1' || channel === '1') appendDynamicGenres(genres, '2', '女-');
    if (channel === '-1' || channel === '2') appendDynamicGenres(genres, '3', '出版-');
    if (channel === '-1' || channel === '2') appendPublishGenres(genres);
    if (channel === '-1' && !appendRemoteTags(genres)) {
        var tags = [['霸道', '239'], ['衍生言情', '1214'], ['草根崛起', '1223'], ['萌宠', '1249'], ['宝藏书', '1284']];
        tags.forEach(function(tag) {
            genres.push({ title: '标签 · ' + tag[0], input: 'tag|2|' + tag[1], script: 'source.js' });
        });
    }
    if (channel === '-1' || channel === '3') {
        shortCategories().forEach(function(category) {
            genres.push({ title: '短篇-' + category[0], input: 'story|story_rec_list|' + category[1] + '|' + category[2], script: 'source.js' });
        });
    }
    genres = sortGenresByChannel(genres);
    return Response.success(filterGenres(genres, channel));
}

function sortGenresByChannel(genres) {
    var male = [];
    var female = [];
    var other = [];
    genres.forEach(function(item) {
        if (item.title.indexOf('男-') === 0) male.push(item);
        else if (item.title.indexOf('女-') === 0) female.push(item);
        else other.push(item);
    });
    return male.concat(female).concat(other);
}

function appendDynamicGenres(genres, gender, prefix) {
    var groups;
    try { groups = getCategoryGroups(gender); } catch (error) { return; }
    groups.forEach(function(group) {
        var categories = group && group.list ? group.list : [];
        var groupTitle = group && group.title ? String(group.title) : '动态';
        categories.forEach(function(category) {
            var input = '';
            if (category.category_id && category.category_id != 0) {
                input = 'v5|' + gender + '|' + category.category_id + '|' + (category.category_type || '0') + '|-99|0|-99';
            } else if (String(category.jump_url || '').indexOf('freereader://bookstore_all_books_of_classify?') === 0) {
                try {
                    var jump = JSON.parse(getQueryValue(category.jump_url, 'param'));
                    if (['505','506'].indexOf(String(jump.type)) >= 0 && String(jump.tab) === gender) input = 'classify|' + gender + '|' + jump.type;
                } catch (error) {}
            } else if (gender === '1' || gender === '2') {
                var honors = {'殿堂作品':'hall-of-fame', '风云奖':'book-original-award', '宗师作家':'original-author-master'};
                if (honors[category.title]) input = 'honor|' + honors[category.title] + '|' + gender;
            }
            if (!input) return;
            genres.push({
                title: prefix + groupTitle + ' · ' + (category.title || ''),
                input: input,
                script: 'source.js'
            });
        });
    });
}

function appendRemoteTags(genres) {
    var slot = 'qimao_tag_catalog_v1', saved = {};
    try { saved = JSON.parse(cacheStorage.getItem(slot) || '{}'); } catch (error) {}
    var tags = Array.isArray(saved.tags) ? saved.tags : [];
    if (!tags.length || !(Number(saved.expires) > Date.now())) {
        try {
            var response = fetch('https://cdn.jsdelivr.net/gh/Fzh134679/Wen-Jian-Zhu-da@main/qimao_tags.json', {timeout:15000});
            if (!response || !response.ok) throw 'Tag catalog unavailable';
            var json = response.json(), fresh = [], seen = {};
            if (Number(json.code) !== 200 || !json.data || !json.data.grouped) throw 'Invalid tag catalog';
            Object.keys(json.data.grouped).forEach(function(group) {
                var rows = json.data.grouped[group];
                if (!Array.isArray(rows)) return;
                rows.forEach(function(tag) {
                    var id = String(tag.id || ''), name = String(tag.name || '').trim();
                    if (!/^[1-9]\d*$/.test(id) || !name || seen[id]) return;
                    seen[id] = true;
                    fresh.push({id:id, name:name, group:group});
                });
            });
            if (fresh.length) {
                tags = fresh;
                try { cacheStorage.setItem(slot, JSON.stringify({tags:tags, expires:Date.now() + 3600000})); } catch (error) {}
            }
        } catch (error) {}
    }
    tags.forEach(function(tag) {
        genres.push({title:'标签 · ' + tag.group + ' · ' + tag.name, input:'tag|2|' + tag.id, script:'source.js'});
    });
    return tags.length > 0;
}

function filterGenres(genres, channel) {
    if (channel === "3") return genres.filter(function(item) { return item.title.indexOf("短篇-") === 0; });
    if (channel === "-1") {
        return genres.map(keepGenreTitle);
    }
    if (channel === "0") {
        return genres.filter(function(item) { return item.title.indexOf("男-") === 0; }).map(cleanGenreTitle);
    }
    if (channel === "1") {
        return genres.filter(function(item) { return item.title.indexOf("女-") === 0; }).map(cleanGenreTitle);
    }
    if (channel === "2") {
        return genres.filter(function(item) {
            return item.title.indexOf("男-") !== 0 && item.title.indexOf("女-") !== 0 && item.title.indexOf("短篇-") !== 0;
        }).map(cleanGenreTitle);
    }
    return genres.map(cleanGenreTitle);
}

function appendPublishGenres(genres) {
    [
        ['quote', 'tab_list', 'tab_id', 'Trích dẫn · '],
        ['excellent', 'award_list', 'tab_id', 'Giải thưởng · '],
        ['scene', 'scene_list', 'scene_id', 'Chủ đề đọc · '],
        ['store', 'sections', '', 'Đề cử · ']
    ].forEach(function(group) {
        try {
            var payload = fetchListData(getPublishRequest(group[0], '', '1'));
            (payload[group[1]] || []).forEach(function(item) {
                var title = item.title;
                var id = item[group[2]];
                if (group[0] === 'store') {
                    var header = item.section_header || {};
                    title = header.section_title;
                    id = header.module_id;
                    if (!item.books || !item.books.length) return;
                }
                if (!title || id === undefined || id === null || String(id) === '') return;
                genres.push({ title: group[3] + title, input: 'publish|' + group[0] + '|' + id, script: 'source.js' });
            });
        } catch (error) {}
    });
}

function keepGenreTitle(item) {
    return {
        title: item.title,
        input: item.input,
        script: item.script
    };
}

function cleanGenreTitle(item) {
    var title = item.title.replace(/^男-/, "").replace(/^女-/, "");
    return {
        title: title,
        input: item.input,
        script: item.script
    };
}
