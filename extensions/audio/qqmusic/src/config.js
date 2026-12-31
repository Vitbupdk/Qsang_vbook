var SOURCE_URL = "https://y.qq.com";
var PROVIDER = "qq";
var ID_KEY = "mid";
var SONG_PATH = "/n/ryqq/songDetail/";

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
    var result = requestJson("https://u.y.qq.com/cgi-bin/musicu.fcg", {
        comm:{uin:0, format:"json", ct:24, cv:0},
        req_0:{module:"vkey.GetVkeyServer", method:"CgiGetVkey", param:{
            guid:String(Date.now()), songmid:[id], songtype:[0], uin:"0", loginflag:0, platform:"20"
        }}
    });
    var data = result.req_0 && result.req_0.code === 0 && result.req_0.data;
    var item = data && data.midurlinfo && data.midurlinfo[0];
    if (result.code !== 0 || !item || !item.purl || !data.sip || !data.sip.length) throw new Error("QQ Music không cấp link phát cho bài hát này. Bài hát có thể cần đăng nhập hoặc bị giới hạn.");
    return /^https?:\/\//.test(item.purl) ? item.purl : data.sip[0] + item.purl;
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

var QQ_COMM = {"ct": "11", "cv": "14090508", "v": "14090508", "tmeAppID": "qqmusic", "phonetype": "EBG-AN10", "deviceScore": "553.47", "devicelevel": "50", "newdevicelevel": "20", "rom": "HuaWei/EMOTION/EmotionUI_14.2.0", "os_ver": "12", "OpenUDID": "0", "OpenUDID2": "0", "QIMEI36": "0", "udid": "0", "chid": "0", "aid": "0", "oaid": "0", "taid": "0", "tid": "0", "wid": "0", "uid": "0", "sid": "0", "modeSwitch": "6", "teenMode": "0", "ui_mode": "2", "nettype": "1020", "v4ip": ""};
