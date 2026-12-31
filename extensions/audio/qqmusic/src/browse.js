function browseJson(path) {
    var response = fetch("https://c.y.qq.com/" + path, {headers: {"Referer": "https://y.qq.com/"}, timeout: 25000});
    if (!response.ok) throw new Error("QQ Music trả HTTP " + response.status);
    var result = response.json();
    if (result.code !== 0) throw new Error("QQ Music không trả dữ liệu danh sách (code " + result.code + ").");
    return result;
}
function browseTabs() {
    return [{title: "Playlist nổi bật", input: JSON.stringify({category: "10000000", sort: "3"}), script: "list.js"}, {title: "Playlist mới", input: JSON.stringify({category: "10000000", sort: "2"}), script: "list.js"}];
}
function browseGenres() {
    var result = browseJson("splcloud/fcgi-bin/fcg_get_diss_tag_conf.fcg?format=json&g_tk=5381&inCharset=utf8&outCharset=utf-8");
    var out = [];
    (result.data.categories || []).forEach(function (group) {
        (group.items || []).forEach(function (item) {
            if (item.usable !== 1) return;
            out.push({title: group.categoryGroupName + " · " + item.categoryName, input: JSON.stringify({category: String(item.categoryId), sort: "3"}), script: "list.js"});
        });
    });
    if (!out.length) throw new Error("QQ Music không trả danh mục.");
    return out;
}
function browseList(input, page) {
    var options = JSON.parse(input || "{}");
    var number = Math.max(1, parseInt(page || "1", 10) || 1);
    var start = (number - 1) * 30;
    var data = browseJson("splcloud/fcgi-bin/fcg_get_diss_by_tag.fcg?format=json&g_tk=5381&inCharset=utf8&outCharset=utf-8&categoryId=" + encodeURIComponent(options.category || "10000000") + "&sortId=" + encodeURIComponent(options.sort || "3") + "&sin=" + start + "&ein=" + (start + 29)).data;
    var items = (data.list || []).map(function (item) {
        return {name: String(item.dissname), link: BASE_URL + "/n/ryqq/playlist/" + item.dissid, cover: coverUrl(item.imgurl), description: String(item.creator && item.creator.name || ""), host: BASE_URL};
    });
    return {items: items, next: items.length && start + items.length < Number(data.sum) ? String(number + 1) : ""};
}
function isPlaylist(url) { return /\/playlist\/\d+/.test(String(url)); }
function playlistData(url) {
    var match = String(url).match(/\/playlist\/(\d+)/);
    if (!match) throw new Error("Liên kết playlist không hợp lệ.");
    var result = browseJson("qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=" + match[1] + "&format=json&g_tk=5381");
    var data = result.cdlist && result.cdlist[0];
    if (!data) throw new Error("Playlist không có dữ liệu.");
    return data;
}
function playlistDetail(url) {
    var data = playlistData(url);
    return {name: String(data.dissname), author: String(data.nickname || data.nick || ""), cover: coverUrl(data.logo), url: normalizeUrl(url), host: BASE_URL, type: "audio", format: "album", locale: "zh-CN", ongoing: false, description: escapeHtml(data.desc), detail: String(data.songnum) + " bài hát", genres: (data.tags || []).map(function (tag) { return {title: String(tag.name), input: JSON.stringify({category: String(tag.id), sort: "3"}), script: "list.js"}; }), tags: [], suggests: [], comments: [], reviews: []};
}
function playlistToc(url) {
    var data = playlistData(url);
    var out = (data.songlist || []).filter(function (item) { return item.songmid; }).map(function (item) {
        var song = {id: item.songmid, name: item.songname, author: (item.singer || []).map(function (s) { return s.name; }).join(" / "), album: item.albumname || "", cover: item.albummid ? "https://y.qq.com/music/photo_new/T002R300x300M000" + item.albummid + ".jpg" : "", duration: item.interval};
        return {name: song.name + " — " + song.author, url: songLink(song), host: BASE_URL};
    });
    if (!out.length) throw new Error("Playlist không có bài hát có thể đọc.");
    return out;
}
