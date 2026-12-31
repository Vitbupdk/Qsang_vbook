var SOURCE_URL = "https://songsearch.kugou.com";
var PROVIDER = "kg";
var ID_KEY = "hash";
var SONG_PATH = "/kg";

var BASE_URL = SOURCE_URL;
try { if (DOMAIN) BASE_URL = String(DOMAIN).replace(/\/$/, ""); } catch (e) {}
var UA = "okhttp/5.0.0-alpha.14";
function normalizeUrl(url) { return String(url || "").replace(/^https?:\/\/[^/]+/, BASE_URL); }
function queryValue(url, key) {
    var match = String(url || "").match(new RegExp("[?&]" + key + "=([^&#]*)"));
    return match ? decodeURIComponent(match[1]) : "";
}
function requestJson(url, body) {
    var options = {headers: {"User-Agent": UA, "Referer": BASE_URL + "/"}, timeout: 25000};
    if (body !== undefined) {
        options.method = "POST";
        options.headers["Content-Type"] = "application/json; charset=utf-8";
        options.body = JSON.stringify(body);
    }
    var response = fetch(url, options);
    if (!response.ok) throw new Error("API trả HTTP " + response.status);
    return response.json();
}
function coverUrl(value) { return String(value || "").replace("{size}", "480").replace(/^http:/, "https:"); }
function escapeHtml(value) { return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function songLink(song) {
    var params = {};
    params[ID_KEY] = String(song.id);
    params.name = song.name; params.singer = song.author; params.cover = song.cover;
    params.album = song.album; params.dur = String(song.duration || "");
    return BASE_URL + SONG_PATH + (PROVIDER === "qq" ? encodeURIComponent(song.id) : "") + "?" + Object.keys(params).map(function (key) { return key + "=" + encodeURIComponent(params[key] || ""); }).join("&");
}
function songInfo(url) {
    url = normalizeUrl(url);
    var id = queryValue(url, ID_KEY);
    if (PROVIDER === "qq" && !id) { var match = url.match(/\/songDetail\/([a-zA-Z0-9]+)/); if (match) id = match[1]; }
    if (!id || !(PROVIDER === "netease" ? /^\d+$/.test(id) : /^[a-zA-Z0-9]+$/.test(id))) throw new Error("Liên kết thiếu mã bài hát hợp lệ.");
    return {id: id, name: queryValue(url, "name"), author: queryValue(url, "singer"), cover: queryValue(url, "cover"), album: queryValue(url, "album"), duration: queryValue(url, "dur"), url: url};
}
function searchItems(songs, page, total) {
    var list = songs.filter(function (song) { return song.id && song.name; }).map(function (song) {
        return {name: song.name, link: songLink(song), cover: song.cover, description: song.author + (song.album ? " · " + song.album : ""), host: BASE_URL};
    });
    var more = total === undefined ? songs.length >= 30 : page * 30 < Number(total);
    return Response.success(list, list.length && more ? String(page + 1) : "");
}
function resolveAudio(id) {
    var data = requestJson("https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=" + encodeURIComponent(id));
    var url = data && data.url;
    if (typeof url !== "string" || !/^https?:\/\//.test(url)) {
        if (data && /付费/.test(String(data.error || ""))) throw new Error("Kugou yêu cầu trả phí cho bài hát này.");
        throw new Error("Kugou không cấp link phát. " + String(data && data.error || "Bài hát có thể bị giới hạn."));
    }
    return url;
}
function lyricData(id) {
    try {
        var text = "";
        if (PROVIDER === "qq") {
            var data = requestJson("https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?format=json&nobase64=1&songmid=" + encodeURIComponent(id));
            text = data.lyric || "";
            if (text) text = String(text).split("\n").map(function (line) { return Html.parse("<p>" + line + "</p>").text(); }).join("\n");
        } else if (PROVIDER === "kg") {
            var response = fetch("https://m.kugou.com/app/i/krc.php?cmd=100&hash=" + encodeURIComponent(id) + "&timelength=1", {headers: {"User-Agent": UA}, timeout: 15000});
            if (response.ok) text = response.text();
        } else {
            var data = requestJson("http://interface.music.163.com/api/song/lyric?id=" + encodeURIComponent(id) + "&os=Linux&lv=-1&kv=-1&tv=-1");
            text = data.lrc && data.lrc.lyric || "";
        }
        return /\[\d+:\d+/.test(text) ? [{data: String(text), type: "lrc", label: "Lời bài hát", language: "zh"}] : [];
    } catch (e) { return []; }
}
