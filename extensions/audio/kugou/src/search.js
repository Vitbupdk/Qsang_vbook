load('config.js');
function execute(keyword, page) {
    try {
        keyword = String(keyword || '').trim();
        if (!keyword) return Response.error('Nhập tên bài hát hoặc ca sĩ.');
        var number = Math.max(1, parseInt(page || '1', 10) || 1);
        var response = fetch(BASE_URL + "/song_search_v2?keyword=" + encodeURIComponent(keyword) + "&page=" + number + "&pagesize=30&userid=0&clientver&platform=WebFilter&filter=2&iscorrection=1&privilege_filter=0&area_code=1");
        if (!response.ok) throw new Error("Kugou trả HTTP " + response.status);
        var result = response.json();
        if (result.status !== 1 || !result.data) throw new Error("Kugou từ chối tìm kiếm: " + String(result.error_msg || result.error_code));
        var songs = (result.data.lists || []).map(function (item) {
            return {id: item.FileHash, name: item.SongName + (item.Suffix || ""), author: item.SingerName || "", album: item.AlbumName || "", cover: coverUrl(item.Image), duration: item.Duration};
        });
        return searchItems(songs, number, result.data.total);
    } catch (e) { return Response.error(String(e.message || e)); }
}
