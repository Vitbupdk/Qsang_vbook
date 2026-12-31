var BASE_URL = "https://www.qimao.com";
try {
    if (DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (error) {
}

var API_BC_HOST = "https://api-bc.wtzw.com";
var API_KS_HOST = "https://api-ks.wtzw.com";
var SIGN_KEY = "d3dGiJc651gSQ8w1";

function normalizeUrl(url) {
    url = String(url || "").trim();
    if (/^(?:https?:)?\/\//i.test(url)) return url.replace(/^(?:https?:)?\/\/[^/?#]+/i, BASE_URL);
    if (/^(?:www\.|m\.)?qimao\.com\//i.test(url)) return url.replace(/^[^/]+/, BASE_URL);
    return BASE_URL + "/" + url.replace(/^\/+/, "");
}

function parseBookId(url) {
    var text = String(url || "");
    var match = /[?&]id=(\d+)/.exec(text);
    if (match) return match[1];
    match = /\/shuku\/(\d+)/.exec(text);
    if (match) return match[1];
    match = /book\/detail\/(\d+)/.exec(text);
    if (match) return match[1];
    match = /^(\d+)$/.exec(text);
    if (match) return match[1];
    match = /(\d+)/.exec(text);
    return match ? match[1] : "";
}

function getQueryValue(url, name) {
    var text = String(url || "");
    var pattern = new RegExp("[?&]" + name + "=([^&]+)");
    var match = pattern.exec(text);
    if (!match && text.indexOf("?") === -1) {
        pattern = new RegExp("(^|&)" + name + "=([^&]+)");
        match = pattern.exec(text);
        if (match) return decodeURIComponent(match[2]);
    }
    if (!match) return "";
    return decodeURIComponent(match[1]);
}

function getGenreFilter() {
    var value = "";
    try {
        if (typeof CONFIG_GENRE !== "undefined") value = normalizeGenreFilter(CONFIG_GENRE);
    } catch (e) {}
    if (value !== "") return value;

    value = normalizeGenreFilter(getConfigValue("CONFIG_GENRE", ""));
    if (value !== "") return value;

    return "-1";
}

function normalizeGenreFilter(value) {
    if (value === null || typeof value === "undefined") return "";
    var text = (value + "").replace(/^\s+|\s+$/g, "");
    if (text === "full" || text === "Tất cả") return "-1";
    if (text === "nam" || text === "Truyện nam") return "0";
    if (text === "nữ" || text === "Truyện nữ") return "1";
    if (text === "XB" || text === "Sách xuất bản") return "2";
    if (text === "ngan" || text === "Truyện ngắn") return "3";
    return "";
}

function getConfigValue(key, fallback) {
    try {
        var value = localConfig.getItem(key);
        if (value) return (value + "").replace(/^\s+|\s+$/g, "");
    } catch (e) {}
    return fallback || "";
}

function getCommonHeaders() {
    return getApiHeaders("unknown");
}

function getApiHeaders(channel) {
    var headers = {
        "app-version": "80400",
        "platform": "android",
        "reg": "0",
        "AUTHORIZATION": "",
        "application-id": "com.kmxs.reader",
        "net-env": "1",
        "channel": channel || "unknown",
        "qm-params": ""
    };
    var keys = Object.keys(headers).sort();
    var signed = "";
    for (var i = 0; i < keys.length; i++) signed += keys[i] + "=" + headers[keys[i]];
    headers.sign = CryptoJS.MD5(signed + SIGN_KEY).toString();
    return headers;
}

function signParams(params) {
    var keys = Object.keys(params).sort();
    var signed = "";
    for (var i = 0; i < keys.length; i++) signed += keys[i] + "=" + params[keys[i]];
    params.sign = CryptoJS.MD5(signed + SIGN_KEY).toString();
    return params;
}

function queryString(params) {
    var keys = Object.keys(params).sort();
    var query = [];
    for (var i = 0; i < keys.length; i++) query.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(params[keys[i]]));
    return query.join("&");
}

function readApiData(response) {
    if (!response || !response.ok) throw "Không tải được dữ liệu Qimao.";
    var json = response.json();
    if (json && json.code !== undefined && Number(json.code) !== 0 && Number(json.code) !== 200) {
        throw "API Qimao: " + String(json.message || json.msg || json.code);
    }
    if (!json || !json.data || typeof json.data !== "object" || Array.isArray(json.data)) {
        throw "Dữ liệu Qimao không hợp lệ.";
    }
    return json.data;
}

function getPublishRequest(kind, id, page) {
    var params;
    if (kind === 'store') {
        params = signParams({ book_id: '', book_privacy: '1', count: '3', new_num: '4', new_user: '1',
            part: '1', publish_tab_ab_test: '1', read_preference: '0', refresh_state: '4',
            scene_num: '5', select_num: '6', tab_type: '3', upload_ids: '[]' });
        return { url: API_BC_HOST + '/api/v7/book-store', method: 'POST', body: queryString(params) };
    }
    if (kind === 'quote') {
        params = { page: page || '1' };
        if (id !== undefined && id !== null && String(id) !== '') params.tab_id = String(id);
    }
    else if (kind === 'excellent') params = { tab_id: id || '' };
    else if (kind === 'scene') params = { page: page || '1', scene_id: id || '104', need_scenes: '1' };
    else return null;
    return { url: API_BC_HOST + '/api/v1/publish/' + kind + '?' + queryString(signParams(params)) };
}

function fetchListData(request) {
    var headers = getCommonHeaders();
    var options = {method: request.method || 'GET', headers: headers};
    if (request.method === 'POST') {
        headers['Content-Type'] = 'application/x-www-form-urlencoded';
        options.body = request.body;
    }
    return readApiData(fetch(request.url, options));
}

function getCategoryGroups(gender) {
    var params = signParams({ gender: '0', category_id: '0', tab_type: gender, cache_ver: '' });
    var data = fetchListData({ url: API_BC_HOST + '/api/v5/category/index?' + queryString(params) });
    return Array.isArray(data.category_list) ? data.category_list : [];
}

function categoryParams(parts, page) {
    return {
        gender: parts[1] || '1', category_id: parts[2] || '0', category_type: parts[3] || '0',
        words: parts[4] || '-99', sort: parts[5] || '0', over: parts[6] || '-99',
        need_filters: '1', page: page, need_category: '0', imei_ip: '2937357107',
        book_privacy: '1', read_preference: '0'
    };
}

function getV5CategoryRequest(params) {
    params.book_preference = params.gender;
    params.from = '4';
    return { url: API_BC_HOST + '/api/v5/category/get-list?' + queryString(signParams(params)) };
}

function getCatalogRequest(parts, page) {
    if (['1', '2', '3'].indexOf(parts[1]) === -1 || !/^[1-9]\d*$/.test(parts[2]) || parts[3] !== '2' ||
        !/^(?:-99|[1-4])$/.test(parts[4]) || !/^[1-4]$/.test(parts[5]) || !/^(?:-99|0|1)$/.test(parts[6])) return null;
    return getV5CategoryRequest(categoryParams(parts, page));
}

function mapCatalogBooks(books, published) {
    return books.filter(function(book) { return book && book.id; }).map(function(book) {
        return {
            name: book.title || '',
            link: BASE_URL + '/shuku/' + book.id + '/',
            cover: book.image_link || '',
            description: book.author || (published ? book.sub_title || book.recommend_words || '' : ''),
            host: BASE_URL
        };
    });
}

function shortCategories() {
    return [
        ["全部📌", "0", "0"],
        ["都市🏙️", "758", "2"],
        ["豪门总裁🧳", "682", "2"],
        ["古代📜", "604", "2"],
        ["复仇💢", "790", "2"],
        ["奇闻异事👽", "769", "2"],
        ["重生🌱", "779", "2"],
        ["奇幻🧝", "678", "2"],
        ["打脸虐渣💥", "739", "2"],
        ["校园🏫", "691", "2"],
        ["幻想言情🦋", "774", "2"],
        ["现实题材📓", "12", "2"],
        ["悬疑🧐", "27", "2"]
    ];
}

var REVIEW_API_HOST = "https://api-cmnt.wtzw.com";
var REVIEW_LOGIN_HOST = "https://xiaoshuo.wtzw.com";
var REVIEW_CHANNEL = "qm-guanfang_lf";
var REVIEW_BASE64 = "+/0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
var REVIEW_PARAM_MAP = "PXMUlErYWbdJ9saI0oy_HGitgNA8Fk3hfRqC4pmBOuc6Kx5T-2zSZ1VvjQ7DwnLe";

function reviewRandom(length) {
    var out = "";
    while (out.length < length) out += Math.random().toString(16).slice(2);
    return out.slice(0, length);
}

function reviewPad(value) {
    value = String(value);
    return value.length < 2 ? "0" + value : value;
}

function reviewDate(includeTime) {
    var date = new Date();
    var value = date.getFullYear() + reviewPad(date.getMonth() + 1) + reviewPad(date.getDate());
    if (includeTime) value += reviewPad(date.getHours()) + reviewPad(date.getMinutes()) + reviewPad(date.getSeconds());
    return value;
}

function reviewMap(value) {
    var out = "";
    value = String(value || "");
    for (var i = 0; i < value.length; i++) {
        var index = REVIEW_BASE64.indexOf(value.charAt(i));
        out += index >= 0 ? REVIEW_PARAM_MAP.charAt(index) : value.charAt(i);
    }
    return out;
}

function reviewDevice() {
    var device = {};
    try { device = JSON.parse(localStorage.getItem("qimao_review_device") || "{}"); } catch (e) {}
    if (!device.uuid) device.uuid = reviewRandom(32);
    if (!device.deviceId) device.deviceId = reviewDate(true) + reviewRandom(48);
    if (!device.uid) device.uid = reviewRandom(16);
    if (!device.mac) device.mac = "02:" + reviewRandom(10).match(/../g).join(":");
    localStorage.setItem("qimao_review_device", JSON.stringify(device));
    return device;
}

function reviewParamsValue(device) {
    var fields = [
        ["gender", "0"], ["static_score", "0.4"], ["uuid", device.uuid],
        ["device-id", device.deviceId], ["mac", device.mac], ["sourceuid", device.uid],
        ["sys-ver", "12"], ["phone-level", "M"], ["app_ver", "80400"],
        ["imei", ""], ["model", "23117RK66C"], ["wlb-imei", ""],
        ["wlb-uid", device.uid], ["client-id", device.uid], ["brand", "Redmi"],
        ["make", "Redmi"], ["net_env", "1"]
    ];
    var parts = [];
    for (var i = 0; i < fields.length; i++) {
        parts.push(JSON.stringify(fields[i][0]) + ":" + JSON.stringify(String(fields[i][1])));
    }
    var encoded = CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse("{" + parts.join(",") + "}"));
    return reviewMap(encoded.replace(/[=\r\n]/g, ""));
}

function reviewHeaders(token) {
    var device = reviewDevice();
    var qmParams = reviewParamsValue(device);
    var headers = {
        "AUTHORIZATION": token || "",
        "app-version": "80400",
        "application-id": "com.kmxs.reader",
        "channel": REVIEW_CHANNEL,
        "is-white": "0",
        "net-env": "1",
        "platform": "android",
        "qm-params": qmParams,
        "reg": ""
    };
    var order = ["AUTHORIZATION", "app-version", "application-id", "channel", "is-white", "net-env", "platform", "qm-params", "reg"];
    var signed = "";
    for (var i = 0; i < order.length; i++) signed += order[i] + "=" + headers[order[i]];
    headers.sign = CryptoJS.MD5(signed + SIGN_KEY).toString();
    headers["qm-uaf"] = reviewDate(false) + "-" + device.uid;
    headers["qm-it"] = String(Math.floor(Date.now() / 1000));
    headers["qm-ii"] = String(Number(headers["qm-it"]) % 10000000000);
    headers["no-permiss"] = "3";
    headers["user-agent"] = "webviewversion/0";
    return headers;
}

function getCommentsMode() {
    var value = "";
    try { if (typeof CONFIG_COMMENTS !== "undefined") value = CONFIG_COMMENTS; } catch (e) {}
    if (!value) {
        try { value = localConfig.getItem("CONFIG_COMMENTS") || ""; } catch (e) {}
    }
    value = String(value).replace(/^\s+|\s+$/g, "");
    if (value === "Tắt bình luận") return "off";
    if (value === "Tất cả phản hồi") return "full";
    return value === "off" || value === "full" ? value : "20";
}

function getReviewToken() {
    var token = localStorage.getItem("qimao_review_token") || "";
    var expires = Number(localStorage.getItem("qimao_review_exp") || 0);
    if (token && expires > Math.floor(Date.now() / 1000) + 60) return token;
    var form = signParams({ cancell_check: "1", gender: "0" });
    var headers = reviewHeaders("");
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    var response = fetch(REVIEW_LOGIN_HOST + "/api/v1/login/tourist", {
        method: "POST",
        headers: headers,
        body: queryString(form)
    });
    if (!response || !response.ok) return "";
    var json = response.json();
    token = json && json.data ? String(json.data.token || "") : "";
    if (token) {
        localStorage.setItem("qimao_review_token", token);
        localStorage.setItem("qimao_review_exp", String(Math.floor(Date.now() / 1000) + 3300));
    }
    return token;
}

function readFilterConfig(name, fallback) {
    var value = "";
    try {
        if (name === "CONFIG_WORDS" && typeof CONFIG_WORDS !== "undefined") value = CONFIG_WORDS;
        else if (name === "CONFIG_STATUS" && typeof CONFIG_STATUS !== "undefined") value = CONFIG_STATUS;
        else if (name === "CONFIG_SORT" && typeof CONFIG_SORT !== "undefined") value = CONFIG_SORT;
        else if (name === "CONFIG_NEW_WORDS" && typeof CONFIG_NEW_WORDS !== "undefined") value = CONFIG_NEW_WORDS;
    } catch (e) {}
    if (!value) {
        try { value = localConfig.getItem(name) || ""; } catch (configError) {}
    }
    value = String(value || "").replace(/["']/g, "").replace(/^\s+|\s+$/g, "");
    return value || fallback;
}

function getSharedFilters() {
    var words = readFilterConfig("CONFIG_WORDS", "full");
    var status = readFilterConfig("CONFIG_STATUS", "tatca");
    var sort = readFilterConfig("CONFIG_SORT", "macdinh");
    words = ({ "Tất cả": "full", "Dưới 500.000 chữ": "duoi50", "Trên 3 triệu chữ": "tren300" })[words] || words;
    status = ({ "Tất cả": "tatca", "Đang ra": "dangra", "Hoàn thành": "hoanthanh" })[status] || status;
    sort = ({ "Mặc định": "macdinh", "Điểm cao": "diem", "Truyện mới": "truyenmoi" })[sort] || sort;
    return {
        words: ["full", "duoi50", "tren300"].indexOf(words) >= 0 ? words : "full",
        status: ["tatca", "dangra", "hoanthanh"].indexOf(status) >= 0 ? status : "tatca",
        sort: ["macdinh", "diem", "truyenmoi"].indexOf(sort) >= 0 ? sort : "macdinh"
    };
}
