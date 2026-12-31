load('sign.js');
load('config.js');
load('crypto.js');
load('comment_sign.js');
load('playback_v5.js');
load('series_metadata.js');

function hongguoDetailEpisodes(rows, series, complete) {
    if (!Array.isArray(rows)) return [];
    var ids = {}, indexes = {}, episodes = [];
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        if (!row) return [];
        var owner = row.series_id_str || row.series_id, vid = String(row.vid || '');
        var index = Number(row.vid_index == null && !complete ? i + 1 : row.vid_index);
        if (complete && (index > rows.length || !/^\d+$/.test(vid) || row.disable_play || row.has_permission === false)) return [];
        if (!/^(?:\d{1,30}|v1_[A-Za-z0-9_-]{8,128})$/.test(vid) ||
            (typeof row.vid === 'number' && row.vid > 9007199254740991) ||
            (owner != null && String(owner) !== series) || ids[vid] ||
            index <= 0 || !isFinite(index) || index % 1 !== 0 || indexes[index]) return [];
        ids[vid] = true;
        indexes[index] = true;
        episodes.push({vid:vid, vid_index:index});
    }
    return episodes.sort(function(a, b) { return a.vid_index - b.vid_index; });
}

function hongguoHasEpisodeGaps(episodes) {
    // Episode numbers are positive, unique and sorted by the directory parsers.
    return episodes.length > 0 && episodes[episodes.length - 1].vid_index !== episodes.length;
}

function execute(url) {
    try {
        url = normalizeUrl(url);
        var id = seriesId(url), episodes = [], expected = 0, more = false;
        try {
            var data = getDetail(url);
            expected = hongguoEpisodeCount(data.episode_cnt);
            more = hongguoHasMore(data.has_more);
            episodes = hongguoDetailEpisodes(data.video_list, id);
        } catch (error) {
            if (error.hgTerminal && String(error.message || error).indexOf('BOOK_FULLLY_REMOVE') < 0) throw error;
        }
        var preview = episodes.some(function(episode) {
            return episode && /^v1_/.test(String(episode.vid || ''));
        });
        var gaps = hongguoHasEpisodeGaps(episodes);
        if (!episodes.length || !expected || expected > episodes.length || preview || more || gaps) {
            try {
                episodes = hongguoEpisodeDirectory(id, Math.max(expected, episodes.length));
                more = false;
                preview = false;
            } catch (error) {
                try {
                    var directory = hongguoBrowseDirectory(id, expected);
                    if (directory.length > episodes.length ||
                        ((preview || gaps) && directory.length === episodes.length && !hongguoHasEpisodeGaps(directory))) {
                        episodes = directory;
                        more = false;
                        preview = false;
                    }
                } catch (directoryError) {
                    if (!episodes.length) throw directoryError;
                }
            }
        }
        if (!episodes.length) return Response.error('Hongguo chưa trả danh sách tập.');
        var chapters = episodes.map(function(episode, i) {
            return {name: '第' + String(episode.vid_index || (i + 1)) + '集',
                url: BASE_URL + '/player/' + id + '/' + String(episode.vid), host: BASE_URL};
        });
        if (expected > chapters.length) {
            chapters.unshift({name: '已获取 ' + chapters.length + '/' + expected + ' 集', type: 'section'});
        } else if (more || hongguoHasEpisodeGaps(episodes) || (!expected && preview)) {
            chapters.unshift({name: '目录可能不完整', type: 'section'});
        }
        return Response.success(chapters);
    } catch (e) { return Response.error(String(e.message || e)); }
}
