load('config.js');
function execute(keyword, page) {
    try {
        keyword = String(keyword || '').trim();
        if (!keyword) return Response.error('Nhập tên bài hát hoặc ca sĩ.');
        var number = Math.max(1, parseInt(page || '1', 10) || 1);
        var body = {comm: QQ_COMM, req: {module: "music.search.SearchCgiService", method: "DoSearchForQQMusicMobile", param: {search_type: 0, query: keyword, page_num: number, num_per_page: 30, highlight: 0, nqc_flag: 0, multi_zhida: 0, cat: 2, grp: 1, sin: 0, sem: 0}}};
        var result = requestJson("https://u.y.qq.com/cgi-bin/musicu.fcg", body);
        if (result.code !== 0 || !result.req || result.req.code !== 0) throw new Error("QQ Music từ chối tìm kiếm: " + String(result.req && result.req.code !== undefined ? result.req.code : result.code));
        var data = result.req.data;
        var songs = (data.body.item_song || []).map(function (item) {
            return {id: item.mid, name: item.name + (item.title_extra || ""), author: (item.singer || []).map(function (s) {return s.name;}).join(" / "), album: item.album && item.album.name || "", cover: item.album && item.album.mid ? "https://y.qq.com/music/photo_new/T002R300x300M000" + item.album.mid + ".jpg" : "", duration: item.interval};
        });
        return searchItems(songs, number, data.meta && data.meta.sum);
    } catch (e) { return Response.error(String(e.message || e)); }
}
