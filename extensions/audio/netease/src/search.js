load('config.js');
function execute(keyword, page) {
    try {
        keyword = String(keyword || '').trim();
        if (!keyword) return Response.error('Nhập tên bài hát hoặc ca sĩ.');
        var number = Math.max(1, parseInt(page || '1', 10) || 1);
        var result = requestJson(BASE_URL + "/api/search/get/web?s=" + encodeURIComponent(keyword) + "&type=1&offset=" + ((number - 1) * 30) + "&total=true&limit=30");
        if (result.code === -462) throw new Error("NetEase yêu cầu xác minh truy cập (code -462). Chưa thể tìm kiếm từ kết nối hiện tại.");
        if (result.code !== 200 || !result.result || typeof result.result !== "object") throw new Error("NetEase không trả dữ liệu tìm kiếm có thể đọc được (code " + result.code + ").");
        var songs = (result.result.songs || []).map(function (item) {
            var artists = item.artists || [];
            return {id: item.id, name: item.name, author: artists.map(function (s) {return s.name;}).join(" / "), album: item.album && item.album.name || "", cover: coverUrl(artists[0] && artists[0].img1v1Url || item.album && item.album.artist && item.album.artist.img1v1Url), duration: Math.floor(Number(item.duration) / 1000)};
        });
        return searchItems(songs, number, result.result.songCount);
    } catch (e) { return Response.error(String(e.message || e)); }
}
