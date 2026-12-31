var WEB_URL = "https://www.kugou.com";
function browseJson(path) {
    var response = fetch("http://mobilecdn.kugou.com/api/v3/" + path, {timeout: 25000});
    if (!response.ok) throw new Error("Kugou trả HTTP " + response.status);
    var result = response.json();
    if (result.status !== 1 || !result.data) throw new Error("Kugou không trả dữ liệu playlist.");
    return result.data;
}
function browseTabs() {
    return [{title: "Playlist đề xuất", input: JSON.stringify({sort: "5"}), script: "list.js"}, {title: "Nghe nhiều", input: JSON.stringify({sort: "6"}), script: "list.js"}, {title: "Được lưu nhiều", input: JSON.stringify({sort: "3"}), script: "list.js"}, {title: "Đang tăng hạng", input: JSON.stringify({sort: "8"}), script: "list.js"}];
}
function browseGenres() {
    var out = browseTabs();
    var groups = browseJson("tag/list?pid=0").info || [];
    groups.forEach(function (group) {
        (group.children || []).forEach(function (tag) {
            if (!tag.special_tag_id) return;
            out.push({title: group.name + " · " + tag.name, input: JSON.stringify({tag: String(tag.special_tag_id)}), script: "list.js"});
        });
    });
    return out;
}
function playlistLink(id) { return WEB_URL + "/yy/special/single/" + id + ".html"; }
function playlistItem(item) { return {name: String(item.specialname), link: playlistLink(item.specialid), cover: coverUrl(item.imgurl), description: String(item.username || item.nickname || ""), host: WEB_URL}; }
function browseList(input, page) {
    var options = JSON.parse(input || "{}");
    var number = Math.max(1, parseInt(page || "1", 10) || 1);
    if (options.tag) {
        var data = browseJson("tag/specialList?tagid=" + encodeURIComponent(options.tag) + "&page=" + number + "&pagesize=30");
        var items = (data.info || []).map(playlistItem);
        return {items: items, next: items.length && number * 30 < Number(data.total) ? String(number + 1) : ""};
    }
    var path = "/yy/special/index/1-" + (options.sort || "5") + "-0.html";
    var response = fetch(WEB_URL + path, {timeout: 25000});
    if (!response.ok) throw new Error("Kugou trả HTTP " + response.status);
    var doc = response.html();
    var items = [];
    doc.select("#ulAlbums > li").forEach(function (item) {
        var id = item.select("a[data-id]").attr("data-id");
        var name = item.select(".top strong a").text();
        if (!id || !name) return;
        items.push({name: name, link: playlistLink(id), cover: coverUrl(item.select(".pic img").attr("_src")), description: item.select(".text").text(), host: WEB_URL});
    });
    if (!items.length) throw new Error("Trang Kugou không trả playlist.");
    // Các liên kết phân trang ẩn của website trả lặp lại trang đầu.
    return {items: items, next: ""};
}
function isPlaylist(url) { return /\/yy\/special\/single\/\d+\.html/.test(String(url)); }
function playlistId(url) {
    var match = String(url).match(/\/single\/(\d+)\.html/);
    if (!match) throw new Error("Liên kết playlist không hợp lệ.");
    return match[1];
}
function playlistDetail(url) {
    var id = playlistId(url);
    var data = browseJson("special/info?specialid=" + id);
    return {name: String(data.specialname), author: String(data.nickname || ""), cover: coverUrl(data.imgurl), url: playlistLink(id), host: WEB_URL, type: "audio", format: "album", locale: "zh-CN", ongoing: false, description: escapeHtml(data.intro), detail: String(data.songcount) + " bài hát", genres: (data.tags || []).map(function (tag) {return {title: String(tag.tagname), input: JSON.stringify({tag: String(tag.tagid)}), script: "list.js"};}), tags: [], suggests: [], comments: [], reviews: []};
}
function playlistToc(url) {
    var id = playlistId(url);
    var out = [], seen = {}, page = 1, total;
    do {
        var data = browseJson("special/song?specialid=" + id + "&page=" + page + "&pagesize=100");
        var items = data.info || [];
        total = Number(data.total);
        var added = 0;
        items.forEach(function (item) {
            if (!item.hash || seen[item.hash]) return;
            seen[item.hash] = true; added++;
            var name = String(item.filename || "");
            var split = name.indexOf(" - ");
            var song = {id: item.hash, name: split >= 0 ? name.substring(split + 3) : name, author: split >= 0 ? name.substring(0, split) : "", album: "", cover: coverUrl(item.trans_param && item.trans_param.union_cover), duration: item.duration};
            out.push({name: name, url: songLink(song), host: BASE_URL});
        });
        if (!added) break;
        page++;
    } while ((page - 1) * 100 < total);
    if (!out.length) throw new Error("Playlist không có bài hát có thể đọc.");
    return out;
}
