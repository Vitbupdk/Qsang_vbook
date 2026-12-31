function normalizeConfigValue(value, fallback) {
    if (value === null || typeof value === "undefined") return fallback;
    var text = String(value).replace(/"/g, "").replace(/^\s+|\s+$/g, "");
    if (!text || text.toLowerCase() === "null" || text.toLowerCase() === "undefined") return fallback;
    return text;
}

var BASE_URL = normalizeConfigValue(
    typeof config_url !== "undefined" ? config_url : "",
    "https://v5.langge.uk"
).replace(/\/$/, "");
var SOURCE_VERSION = "4.11.5.1";
var QT_TOKEN = normalizeConfigValue(typeof qttoken !== "undefined" ? qttoken : "", "");
var SOURCE_FILTER = normalizeConfigValue(
    typeof source_filter !== "undefined" ? source_filter : "",
    "fanqie"
).toLowerCase();
var SOURCE_CHANNEL = normalizeConfigValue(
    typeof source_type !== "undefined" ? source_type : "",
    "Nam"
);
SOURCE_CHANNEL = SOURCE_CHANNEL === "Nữ" || SOURCE_CHANNEL === "女频" ? "女频" : "男频";

function commentsEnabled() {
    var value = normalizeConfigValue(
        typeof comments !== "undefined" ? comments : "",
        "Bật"
    ).toLowerCase();
    return value !== "tắt" && value !== "tat" && value !== "off" && value !== "0";
}

function paragraphCommentSource(source) {
    var name = String(source || "").replace(/^(?:svip_|vip_)/, "");
    return ["番茄", "七猫", "书旗", "塔读", "QQ阅读"].indexOf(name) !== -1 ? name : "";
}

var NOVEL_SOURCES = [
    {"id": "365xiaoshuo", "name": "365小说", "member": true},
    {"id": "qqyuedu", "name": "QQ阅读", "member": true},
    {"id": "sanba", "name": "三八小说", "member": true},
    {"id": "shuqi", "name": "书旗", "member": true},
    {"id": "tingxiaoshuo", "name": "听小说", "member": true},
    {"id": "datang", "name": "大唐小说", "member": true},
    {"id": "tianyue", "name": "天悦小说", "member": true},
    {"id": "xiaoshuokuangren", "name": "小说狂人", "member": true},
    {"id": "xingkong", "name": "星空小说", "member": true},
    {"id": "fengdu", "name": "疯读小说", "member": true},
    {"id": "yueyouapp", "name": "阅友APP", "member": true},
    {"id": "yueyou", "name": "阅友小说", "member": true},
    {"id": "lulu", "name": "鹿鹿", "member": true},
    {"id": "qq", "name": "QQ", "member": false},
    {"id": "wei69", "name": "伪69", "member": false},
    {"id": "tadu", "name": "塔读", "member": false},
    {"id": "xiaomi", "name": "小米", "member": false},
    {"id": "soushu", "name": "搜书神器", "member": false},
    {"id": "jianghu", "name": "江湖", "member": false},
    {"id": "taoxiaoshuo", "name": "淘小说", "member": false},
    {"id": "xiongmao", "name": "熊猫", "member": false},
    {"id": "aixia", "name": "爱下电子书", "member": false},
    {"id": "maoyan", "name": "猫眼", "member": false},
    {"id": "fanqie", "name": "番茄", "member": false},
    {"id": "qimao", "name": "七猫", "member": false},
    {"id": "baidu", "name": "百度", "member": false},
    {"id": "zhihu", "name": "知乎", "member": false},
    {"id": "midu", "name": "米读", "member": false},
    {"id": "dingdian", "name": "顶点", "member": false}
];

function getNovelSources() {
    var result = [];
    NOVEL_SOURCES.forEach(function(item) {
        if (SOURCE_FILTER === "all" || (SOURCE_FILTER === "svip" && item.member)
            || SOURCE_FILTER === item.id || SOURCE_FILTER === item.name) result.push(item.name);
    });
    return result.length ? result : ["番茄"];
}

function getSelectedSource() {
    return getNovelSources().join(",");
}

function apiRequest(path, method, body, server, timeout) {
    var url = (server || BASE_URL) + normalizeDiscoverInput(path);
    var options = {
        method: method || "GET",
        timeout: timeout || 30000,
        headers: {
            "Content-Type": "application/json",
            "Cookie": "qttoken=" + QT_TOKEN + ";"
        }
    };
    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }
    return fetch(url, options);
}

// Mirrors listed by 大灰狼聚合5.11.14(vip完全版).json. Retry transport/JSON failures, not account errors.
var CONTENT_SERVERS = [
    "https://v5.langge.uk", "http://219.154.201.122:5006",
    "https://v4.langge.uk", "https://v2.langge.uk", "https://v7.langge.uk",
    "https://v8.langge.uk", "https://v9.langge.uk", "https://v10.langge.uk"
];
function requestContent(body, review) {
    var servers = [BASE_URL];
    CONTENT_SERVERS.forEach(function(server) {
        if (server !== BASE_URL && (!QT_TOKEN || /^https:/.test(server))) servers.push(server);
    });
    for (var i = 0; i < servers.length; i++) {
        try {
            var response = apiRequest(review ? "/content?review=1" : "/content", "POST", body, servers[i], 8000);
            if (response && response.status >= 400 && response.status < 500) return null;
            var json = parseApi(response);
            if (json && typeof json === "object" && !Array.isArray(json) && json.code !== undefined) {
                if (Number(json.code) === 0) BASE_URL = servers[i];
                return json;
            }
        } catch (error) {}
    }
    return null;
}

function parseApi(response) {
    if (!response || !response.ok) return null;
    try {
        return response.json();
    } catch (error) {
        return null;
    }
}

function getQuery(url, name) {
    var match = String(url).match(new RegExp("[?&]" + name + "=([^&]*)"));
    if (!match) return "";
    try {
        return decodeURIComponent(match[1]);
    } catch (error) {
        return match[1];
    }
}

function makeDetailLink(item) {
    return BASE_URL + "/vbook/detail?book_id=" + encodeURIComponent(item.book_id || "")
        + "&source=" + encodeURIComponent(item.source || "")
        + "&tab=" + encodeURIComponent(item.tab || "小说");
}

function mapBook(item) {
    var descriptions = [];
    if (item.author) descriptions.push(String(item.author));
    if (item.source) descriptions.push(String(item.source));
    if (item.word_number) descriptions.push(String(item.word_number));
    if (item.last_chapter_title) descriptions.push(String(item.last_chapter_title));
    if (item.last_chapter_update_time) descriptions.push(String(item.last_chapter_update_time));
    var tags = [];
    addUniqueText(tags, item.status);
    addUniqueText(tags, item.score ? "⭐ " + item.score : "");
    addUniqueText(tags, item.category);
    String(item.tags || "").split(/[，,、|\/;；]+/).forEach(function(tag) {
        addUniqueText(tags, tag);
    });
    return {
        name: item.book_name || "",
        link: makeDetailLink(item),
        cover: item.thumb_url || "",
        description: descriptions.join(" · "),
        tag: tags.join(" · "),
        host: BASE_URL
    };
}

function addUniqueText(items, value) {
    value = String(value || "").replace(/^\s+|\s+$/g, "");
    if (value && items.indexOf(value) === -1) items.push(value);
}

function mapBooks(items) {
    var data = [];
    var seen = {};
    if (Object.prototype.toString.call(items) !== "[object Array]") return data;
    items.forEach(function(item) {
        if (!item || !item.book_id || !item.book_name || item.book_id === "vip" || item.book_id === "svip") return;
        if (item.tab && item.tab !== "小说") return;
        var source = String(item.source || "").replace(/^(svip_|vip_)/, "");
        var allowed = NOVEL_SOURCES.some(function(entry) { return entry.name === source; });
        var key = item.source + "|" + item.book_id;
        if (!allowed || seen[key]) return;
        seen[key] = true;
        data.push(item);
    });
    var members = [], ordinary = [];
    data.forEach(function(item) {
        var source = String(item.source || "").replace(/^(svip_|vip_)/, "");
        var member = NOVEL_SOURCES.some(function(entry) { return entry.name === source && entry.member; });
        (member ? members : ordinary).push(mapBook(item));
    });
    return members.concat(ordinary);
}

function errorMessage(json, fallback) {
    return json && json.msg ? String(json.msg) : fallback;
}

function getDiscoverItems(source) {
    try {
        var path = "/discovestyle?source=" + encodeURIComponent(source)
            + "&source_type=" + encodeURIComponent(SOURCE_CHANNEL)
            + "&tab=" + encodeURIComponent("小说");
        var json = parseApi(apiRequest(path));
        return json && json.code === 0 && json.data ? json.data : [];
    } catch (error) {
        return [];
    }
}

function splitDiscoverItems(items) {
    var result = { ranks: [], genres: [] };
    var section = "genre";
    items.forEach(function(item) {
        if (!item) return;
        var title = String(item.title || "");
        var url = String(item.url || "");
        if (!url) {
            if (/排行|榜单|榜/.test(title)) section = "rank";
            else if (/分类|标签|频道|主题|题材|类型|角色|背景|年代|风格/.test(title)) section = "genre";
            return;
        }
        if (section === "rank" || /榜$/.test(title)) result.ranks.push(item);
        else result.genres.push(item);
    });
    return result;
}

function normalizeDiscoverInput(url) {
    var value = String(url || "");
    if (/^https?:\/\//i.test(value)) value = value.replace(/^https?:\/\/[^\/]+/i, "");
    return value;
}

function makeGenreInput(source, title) {
    return BASE_URL + "/vbook/search?keyword=" + encodeURIComponent(title || "")
        + "&keyword_source=" + encodeURIComponent(source || "");
}
