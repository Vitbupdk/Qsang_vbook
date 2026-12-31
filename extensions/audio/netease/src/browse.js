function browseJson(path) {
    var response = fetch(BASE_URL + path, {timeout: 25000});
    if (!response.ok) throw new Error("NetEase trả HTTP " + response.status);
    var data = response.json();
    if (data.code === -462) throw new Error("NetEase yêu cầu xác minh truy cập (code -462).");
    if (data.code !== 200) throw new Error("NetEase không trả danh sách (code " + data.code + ").");
    return data;
}
function topLists() {
    var items = browseJson("/api/toplist").list || [];
    if (!items.length) throw new Error("NetEase không trả bảng xếp hạng.");
    return items;
}
function browseTabs() { return [{title: "Bảng xếp hạng", input: "{}", script: "list.js"}]; }
function browseGenres() {
    return topLists().map(function (item) {
        return {title: "Bảng xếp hạng · " + item.name, input: JSON.stringify({playlist: String(item.id)}), script: "list.js"};
    });
}
function playlistSong(item) {
    return {id: item.id, name: item.name, author: (item.artists || []).map(function (artist) {return artist.name;}).join(" / "), cover: coverUrl(item.album && item.album.picUrl), album: item.album && item.album.name || "", duration: Math.floor(Number(item.duration) / 1000)};
}
function browseList(input, page) {
    var options = JSON.parse(input || "{}");
    var number = Math.max(1, parseInt(page || "1", 10) || 1);
    var start = (number - 1) * 30;
    var all;
    if (options.playlist) {
        all = (playlistData(BASE_URL + "/playlist?id=" + encodeURIComponent(options.playlist)).tracks || []).map(function (item) {
            var song = playlistSong(item);
            return {name: song.name, link: songLink(song), cover: song.cover, description: song.author, host: BASE_URL};
        });
    } else {
        all = topLists().map(function (item) {
            return {name: String(item.name), link: BASE_URL + "/playlist?id=" + item.id, cover: coverUrl(item.coverImgUrl), description: String(item.updateFrequency || ""), host: BASE_URL};
        });
    }
    var items = all.slice(start, start + 30);
    return {items: items, next: start + items.length < all.length ? String(number + 1) : ""};
}
function isPlaylist(url) { return /\/playlist\?/.test(String(url)); }
function playlistData(url) {
    var id = queryValue(url, "id");
    if (!/^\d+$/.test(id)) throw new Error("Liên kết playlist không hợp lệ.");
    var data = browseJson("/api/playlist/detail?id=" + id).result;
    if (!data) throw new Error("Playlist không có dữ liệu.");
    return data;
}
function playlistDetail(url) {
    var data = playlistData(url);
    return {name: String(data.name), author: String(data.creator && data.creator.nickname || ""), cover: coverUrl(data.coverImgUrl), url: normalizeUrl(url), host: BASE_URL, type: "audio", format: "album", locale: "zh-CN", ongoing: false, description: escapeHtml(data.description), detail: String(data.trackCount) + " bài hát", tags: [], genres: [], suggests: [], comments: [], reviews: []};
}
function playlistToc(url) {
    var data = playlistData(url);
    var out = (data.tracks || []).filter(function (item) {return item.id;}).map(function (item) {
        var song = playlistSong(item);
        return {name: song.name + " — " + song.author, url: songLink(song), host: BASE_URL};
    });
    if (!out.length) throw new Error("Playlist không có bài hát có thể đọc.");
    if (Number(data.trackCount) > out.length) throw new Error("NetEase chỉ trả " + out.length + "/" + data.trackCount + " bài. Nguồn đang giới hạn nội dung playlist.");
    return out;
}
