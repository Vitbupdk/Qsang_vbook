var BASE_URL = "https://www.bilibili.com";
try {
    if (DOMAIN && /^https:\/\/(?:www\.)?bilibili\.com\/?$/.test(String(DOMAIN))) BASE_URL = String(DOMAIN).replace(/\/$/, "");
} catch (ignored) {}
var API_URL = "https://api.bilibili.com";
var LIVE_URL = "https://live.bilibili.com";
var BILI_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function absoluteUrl(url) {
    url = String(url || "");
    if (!url) return "";
    if (url.indexOf("//") === 0) return "https:" + url;
    if (/^https?:\/\//i.test(url)) return url.replace(/^http:\/\//i, "https://");
    return BASE_URL + (url.charAt(0) === "/" ? url : "/" + url);
}

function normalizeUrl(url) {
    var path = String(url || "").split(/[?#]/)[0];
    var video = path.match(/(?:^|\/)(BV[0-9A-Za-z]{10})\/?$/);
    if (video) {
        var page = String(url).split("#")[0].match(/[?&]p=([^&#]*)/);
        if (page && !/^[1-9]\d*$/.test(page[1])) throw new Error("Phần video Bilibili không hợp lệ.");
        return BASE_URL + "/video/" + video[1] + "/" + (page ? "?p=" + page[1] : "");
    }
    var match = path.match(/(?:^|\/)(ss|ep)(\d+)\/?$/);
    if (!match) throw new Error("Cần URL Bilibili dạng /video/BV… hoặc /bangumi/play/ss…/ep…");
    return BASE_URL + "/bangumi/play/" + match[1] + match[2];
}

function configuredCookie() {
    var cookie = typeof BILI_COOKIE !== "undefined" ? String(BILI_COOKIE) : "";
    return cookie.trim();
}

function requireLogin() {
    var cookie = configuredCookie();
    if (!/(?:^|;\s*)SESSDATA=[^;\s]+/.test(cookie) || /[\r\n]/.test(cookie)) {
        throw new Error("Cần nhập cookie đăng nhập có SESSDATA tại Cài đặt extension → Cookie Bilibili (bắt buộc). Dùng chuỗi cookie, không dùng JSON.");
    }
    var account = requestJson("/x/web-interface/nav");
    if (!account.isLogin) throw new Error("Cookie Bilibili đã hết hạn hoặc chưa đăng nhập. Hãy đăng nhập trên Bilibili và cập nhật cookie trong cấu hình extension.");
}

function requestJson(path, timeout) {
    var live = /^\/(?:xlive|room)\//.test(path);
    var headers = { "User-Agent": BILI_UA, "Referer": (live ? LIVE_URL : BASE_URL) + "/" };
    var cookie = configuredCookie();
    if (path.indexOf("/x/web-interface/search/") === 0 && cookie.indexOf("buvid3=") < 0) {
        var visitor = cacheStorage.getItem("bili-buvid3");
        if (!visitor) {
            var fingerprint = requestJson("/x/frontend/finger/spi");
            visitor = fingerprint.b_3 || "";
            if (visitor) cacheStorage.setItem("bili-buvid3", String(visitor));
        }
        if (visitor) cookie += (cookie ? "; " : "") + "buvid3=" + visitor;
    }
    if (cookie) headers.Cookie = cookie;
    var response;
    try { response = fetch((live ? "https://api.live.bilibili.com" : API_URL) + path, { headers: headers, timeout: timeout || 15000 }); }
    catch (error) { throw new Error("Không kết nối được API Bilibili. Kiểm tra mạng và thử lại."); }
    var httpError = "Bilibili HTTP " + response.status + ". Máy chủ từ chối hoặc không xử lý được yêu cầu; hãy thử lại.";
    if (!response.ok) throw new Error(httpError);
    var json;
    try { json = response.json(); } catch (ignored) {}
    if (!json || typeof json !== "object") throw new Error(response.ok ? "API Bilibili trả dữ liệu không hợp lệ. Hãy thử lại." : httpError);
    if (Number(json.code) === -101) throw new Error("Cookie Bilibili đã hết hạn hoặc chưa đăng nhập. Hãy đăng nhập trên Bilibili và cập nhật cookie trong cấu hình extension.");
    var reason = String(json.message || json.msg || "Không lấy được dữ liệu");
    var data = json.result || json.data || {};
    var areaBlocked = false;
    if (path.indexOf("/playurl?") >= 0) {
        areaBlocked = data.rights && (data.rights.area_limit === true || Number(data.rights.area_limit) === 1);
        var plugins = data.plugins || [];
        for (var i = 0; i < plugins.length; i++) {
            if (plugins[i].name === "AreaLimitPanel" && plugins[i].config && (plugins[i].config.is_block === true || Number(plugins[i].config.is_block) === 1)) areaBlocked = true;
        }
    }
    if (areaBlocked || (Number(json.code) !== 0 && /地区|地區|区域|區域|地域|geo.?restrict|not available in your (?:region|country|area)|region.?restrict/i.test(reason))) {
        throw new Error("Video bị giới hạn khu vực: Bilibili không cho phép xem tại vị trí mạng hiện tại." + (Number(json.code) ? " (" + json.code + ")" : ""));
    }
    if (Number(json.code) !== 0) {
        if (Number(json.code) === -10403) reason = "Bilibili từ chối quyền xem. Kiểm tra quyền VIP/mua phim của tài khoản. " + reason;
        throw new Error(reason + " (" + json.code + ")");
    }
    if (!response.ok) throw new Error(httpError);
    return data;
}

function getSeason(url) {
    var normalized = normalizeUrl(url);
    var match = normalized.match(/\/(ss|ep)(\d+)$/);
    return requestJson("/pgc/view/web/season?" + (match[1] === "ss" ? "season_id=" : "ep_id=") + match[2]);
}

function getVideo(url) {
    var normalized = normalizeUrl(url);
    var match = normalized.match(/\/video\/(BV[0-9A-Za-z]{10})\//);
    if (!match) throw new Error("Cần URL video BV.");
    var video = requestJson("/x/web-interface/view?bvid=" + match[1]);
    var part = normalized.match(/\?p=(\d+)/);
    var number = part ? Number(part[1]) : 1;
    var pages = video.pages || [];
    for (var i = 0; i < pages.length; i++) {
        if (Number(pages[i].page) === number) {
            video.selectedPage = pages[i];
            break;
        }
    }
    if (part && !video.selectedPage) throw new Error("Không tìm thấy phần video đã chọn.");
    return video;
}

function getEpisode(url, season) {
    var normalized = normalizeUrl(url);
    var videoId = normalized.match(/\/video\/(BV[0-9A-Za-z]{10})\//);
    if (videoId) {
        var video = getVideo(normalized);
        if (!video.selectedPage) throw new Error("Không tìm thấy phần video đã chọn.");
        return { bvid: videoId[1], aid: video.aid, cid: video.selectedPage.cid };
    }
    season = season || getSeason(normalized);
    var match = normalized.match(/\/ep(\d+)$/);
    var episodes = season.episodes || [];
    var sections = season.section || [];
    for (var i = 0; i < sections.length; i++) episodes = episodes.concat(sections[i].episodes || []);
    for (var j = 0; j < episodes.length; j++) {
        if (!match || String(episodes[j].id) === match[1]) return episodes[j];
    }
    throw new Error("Chưa có tập để phát.");
}

function liveId(url) {
    var match = /^(?:https?:\/\/)?live\.bilibili\.com\/([1-9]\d*)\/?(?:[?#]\S*)?$/.exec(String(url));
    return match ? match[1] : "";
}

function liveRoom(id) {
    var room = requestJson("/room/v1/Room/get_info?room_id=" + id);
    if (!room.room_id) throw new Error("Không tìm thấy phòng livestream.");
    return room;
}

function liveHistory(id, timeout) {
    if (!/^[1-9]\d*$/.test(String(id))) throw new Error("Mã phòng livestream không hợp lệ.");
    var data = requestJson("/xlive/web-room/v1/dM/gethistory?roomid=" + id, timeout);
    var messages = [];
    (data.room || []).forEach(function (item) {
        var content = String(item.text || "").trim();
        if (!content) return;
        var base = item.user && item.user.base || {};
        messages.push({
            name: item.nickname || base.name || "匿名用户",
            avatar: base.face ? absoluteUrl(base.face) : "",
            content: content, timeline: String(item.timeline || "")
        });
    });
    return messages;
}

function liveStatus(status) {
    return Number(status) === 1 ? "直播中" : Number(status) === 2 ? "轮播中" : "未开播";
}

function liveCards(rooms) {
    var seen = {}, items = [];
    rooms.forEach(function (room) {
        var id = String(room.roomid || room.room_id || "");
        if (!/^[1-9]\d*$/.test(id) || seen[id] || room.is_ad) return;
        seen[id] = true;
        var owner = Html.parse(String(room.uname || "")).text();
        var area = room.cate_name || room.area_v2_name || room.area_name || "";
        var cover = room.cover || room.user_cover || room.keyframe || room.uface || room.face;
        items.push({
            name: Html.parse(String(room.title || "")).text() || owner || "直播间 " + id,
            link: LIVE_URL + "/" + id, cover: cover ? absoluteUrl(cover) : "",
            tag: room.live_status == null ? "直播中" : liveStatus(room.live_status),
            description: (room.title && owner ? owner + " · " : "") + (area || "直播间 " + id)
        });
    });
    return items;
}

function channelId(url) {
    var match = String(url).match(/^(?:https?:\/\/)?space\.bilibili\.com\/([1-9]\d*)\/?(?:[?#]\S*)?$/);
    return match ? match[1] : "";
}

function channelInfo(mid) {
    var data = requestJson("/x/web-interface/card?mid=" + mid);
    var card = data.card;
    if (!card || String(card.mid) !== mid || !card.name) throw new Error("Không tìm thấy kênh Bilibili.");
    return {
        name: card.name, cover: absoluteUrl(card.face), link: "https://space.bilibili.com/" + mid,
        description: (data.archive_count || 0) + " 条投稿 · " + (card.fans || 0) + " 位粉丝",
        intro: card.sign || ""
    };
}

function channelVideos(mid, cursor) {
    var path = "/x/v2/medialist/resource/list?mobi_app=android&type=1&biz_id=" + mid + "&ps=30";
    if (cursor) path += "&oid=" + cursor + "&with_current=false";
    return requestJson(path);
}

function videoCards(items) {
    var seen = {}, result = [];
    items.forEach(function (v) {
        var id = String(v.bvid || v.bv_id || "");
        if (!/^BV[0-9A-Za-z]{10}$/.test(id) || seen[id] || !v.title) return;
        seen[id] = true;
        var owner = v.owner || v.upper || {};
        result.push({
            name: v.author ? Html.parse(String(v.title)).text() : v.title,
            link: BASE_URL + "/video/" + id + "/",
            cover: absoluteUrl(v.pic || v.cover), host: BASE_URL,
            description: owner.name || v.author || v.description || "Bilibili"
        });
    });
    return result;
}

function cards(items, moviesOnly) {
    var result = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (!item.season_id || (moviesOnly && item.season_type && Number(item.season_type) !== 2)) continue;
        result.push({
            name: Html.parse(String(item.title || "")).text(),
            link: BASE_URL + "/bangumi/play/ss" + item.season_id,
            cover: absoluteUrl(item.cover), host: BASE_URL,
            description: item.index_show || item.subTitle || item.desc || "",
            tag: item.badge || ""
        });
    }
    return result;
}

function listMovies(filter, page) {
    return requestJson("/pgc/season/index/result?season_type=2&type=1&sort=0&pagesize=20&page=" + page + "&" + filter);
}

function subtitleList(episode) {
    var query = "?aid=" + episode.aid + "&cid=" + episode.cid;
    if (episode.ep || episode.id) query += "&ep_id=" + (episode.ep || episode.id);
    if (episode.bvid) query += "&bvid=" + encodeURIComponent(episode.bvid);
    var player = requestJson("/x/player/wbi/v2" + query);
    if (player.need_login_subtitle) throw new Error("Bilibili yêu cầu đăng nhập để lấy phụ đề. Hãy cập nhật Cookie Bilibili trong cấu hình.");
    return player.subtitle && player.subtitle.subtitles ? player.subtitle.subtitles : [];
}

function subtitleRank(subtitle) {
    // Prefer original-language transcription over an automatic translation.
    if (Number(subtitle.type) === 1 && subtitle.ai_type !== undefined && Number(subtitle.ai_type) === 0) return 2;
    return Number(subtitle.ai_type) === 1 ? 0 : 1;
}

function vietPhraseSubtitle(list) {
    var best = null;
    var rank = -1;
    for (var i = 0; i < list.length; i++) {
        var subtitle = list[i];
        if (!subtitle.subtitle_url || !/^(?:ai-)?zh(?:-|$)/i.test(subtitle.lan || "")) continue;
        var score = subtitleRank(subtitle);
        if (score > rank) {
            best = subtitle;
            rank = score;
        }
    }
    return best;
}

function playbackRestriction(data) {
    if (data.is_drm) return "Phim dùng DRM; cần xem trong ứng dụng Bilibili.";
    if (data.is_preview) return "Tài khoản hiện chỉ có quyền xem thử. Cần quyền xem đầy đủ trên Bilibili.";
    return "";
}

function errorResponse(error) {
    return Response.error(String(error.message || error));
}
