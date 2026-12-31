load('sign.js');
load('config.js');
load('discovery_data.js');
load('discovery.js');
load('series_metadata.js');
// The short-video player displays returned metadata without applying discovery translation.
function playbackVietnamese(value) {
    var text = String(value || '');
    if (!/[\u3400-\u9fff]/.test(text)) return text;
    try {
        var result = Qt.translate(text, 'vp', {first_capitalize: true});
        if (result && result.translateText) return String(result.translateText);
    } catch (e) {}
    return text;
}
function hongguoDetailGenres(data) {
    var categories = data.category_schema;
    if (typeof categories === 'string') {
        try { categories = JSON.parse(categories); } catch (e) { return []; }
    }
    if (!Array.isArray(categories)) return [];
    var type = {ai_playlet:'ai', playlet:'real', comic_series_rank:'comic'}[hongguoContentKind(data)];
    var rows = type ? hongguoDiscoveryRows(HG_DISCOVERY_TYPES[type]) : [];
    var facets = ['category_dim_theme', 'category_dim_role', 'category_dim_epoch'];
    if (type === 'comic') facets.push('category_dim_art_style');
    var seen = {}, genres = [];
    categories.forEach(function(category) {
        var title = category && typeof category.name === 'string' ? category.name.trim() : '';
        if (!title || seen['$' + title]) return;
        seen['$' + title] = true;
        var row = rows.filter(function(candidate) {
            return facets.indexOf(candidate.type) >= 0 && Array.isArray(candidate.items) &&
                candidate.items.some(function(item) { return String(item.show_name || '').trim() === title; });
        })[0];
        if (row) {
            var filter = {content_type:type};
            filter['browse_' + row.type] = title;
            genres.push({title:title,input:JSON.stringify(filter),script:'genre_list.js'});
        } else {
            genres.push({title:title,input:title,script:'search.js'});
        }
    });
    return genres;
}
function execute(url) {
    try {
        url = normalizeUrl(url);
        var id = seriesId(url);
        var data = getDetail(url);
        var title = String(data.series_title || '').trim();
        var cover = hongguoCover(data.series_cover);
        var intro = String(data.series_intro || '').trim();
        if (!title || !cover || !intro) {
            try {
                var cached = JSON.parse(cacheStorage.getItem('hg-card-v1|' + BASE_URL + '|' + id) || 'null');
                var age = cached && Date.now() - cached.time;
                if (cached && age >= 0 && age < 15 * 60 * 1000) {
                    title = title || cached.title;
                    cover = cover || cached.cover;
                    intro = intro || cached.intro;
                }
            } catch (e) {}
        }
        if (!title) throw new Error('Không lấy được tên phim Hongguo.');
        var hasSeasons = !!(/^[1-9]\d*$/.test(String(data.related_album_id || data.series_group_id || '')) ||
            data.is_multi_season === true || Number(data.is_multi_season) === 1 || Number(data.season_index) > 1 ||
            /(?:第[一二三四五六七八九十百零〇两\d]+[季部]|(?:season|s)\s*\d+)\s*$/i.test(title) ||
            hongguoHasRelatedSeasons(id));
        var genres = hongguoDetailGenres(data);
        var suggests = hasSeasons ? [{title:'同系列',input:id,script:'series_seasons.js'}] : [];
        var similar;
        genres.some(function(genre) {
            if (genre.script !== 'genre_list.js') return false;
            var filter = JSON.parse(genre.input);
            if (!similar || filter.browse_category_dim_theme) similar = filter;
            return !!filter.browse_category_dim_theme;
        });
        if (similar) {
            similar.exclude_series = id;
            suggests.push({title:'同类短剧',input:JSON.stringify(similar),script:'genre_list.js'});
        }
        var episodeCount = hongguoEpisodeCount(data.episode_cnt);
        var detail = episodeCount ? [episodeCount + '集'] : [];
        return Response.success({type: 'video', format: 'short', name: playbackVietnamese(title), cover: cover,
            description: playbackVietnamese(intro), author: '', host: BASE_URL, locale: 'zh-CN',
            detail: detail.concat(hongguoDisplayMetadata(data)).join(' · '),
            ongoing: Number(data.series_status) !== 1,
            genres: genres,
            comment: {title:'评论',input:id,script:'series_comments.js'},
            suggests: suggests});
    } catch (e) { return Response.error(String(e.message || e)); }
}
