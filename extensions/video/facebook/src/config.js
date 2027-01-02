// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/config.js
// Cau hinh, hang so va danh muc the loai cho Facebook Video vBook extension (Rhino ES5).

var BASE_URL = "https://www.facebook.com";
try {
    if (typeof DOMAIN !== "undefined" && DOMAIN) {
        var _domainVal = String(DOMAIN).trim();
        if (_domainVal.indexOf("http") === 0) {
            BASE_URL = _domainVal.replace(/\/+$/, "");
        }
    }
} catch (e) {}

var FB_DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var FB_MOBILE_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

// Default GraphQL doc_ids (overridable via static config).
var FB_DEFAULT_DOC_ID_VIDEO = "7898617533520249";
var FB_DEFAULT_DOC_ID_SAVED = "29296152856643047";
var FB_DEFAULT_DOC_ID_SAVED_NAV = "29135594899364419";
var FB_DEFAULT_DOC_ID_WATCH = "29461920476811591";

var FB_FEATURED_PAGES = [
    {
        name: "Facebook",
        url: "https://www.facebook.com/facebook/videos",
        description: "Trang chính thức của Facebook — video công khai"
    },
    {
        name: "Meta",
        url: "https://www.facebook.com/Meta/videos",
        description: "Trang chính thức của Meta"
    }
];

// Danh muc the loai / chu de (moi chu de co 3 truy van xoay trang de phan trang muot).
var FB_VIDEO_TOPICS = [
    {
        key: "phim_review",
        title: "Phim & Review Phim",
        queries: ["review phim trọn bộ", "tóm tắt phim hay full", "phim hành động thuyết minh"]
    },
    {
        key: "phim_ngan",
        title: "Phim Ngắn & Phim Bộ",
        queries: ["phim ngắn trọn bộ vietsub", "phim cổ trang trọn bộ", "phim ngôn tình tổng tài full"]
    },
    {
        key: "am_nhac",
        title: "Âm Nhạc / Remix / Chill",
        queries: ["nhạc remix chill mixtape", "nhạc trẻ lofi nghe trên xe", "nhạc bolero trữ tình tuyển chọn"]
    },
    {
        key: "kham_pha",
        title: "Khám Phá Thế Giới",
        queries: ["khám phá thế giới thiên nhiên", "khám phá địa điểm bí ẩn", "du lịch khám phá thiên nhiên"]
    },
    {
        key: "ky_thu",
        title: "Chuyện Lạ & Kỳ Thú",
        queries: ["chuyện lạ kỳ thú thế giới", "khoa học bí ẩn thú vị", "sự thật thú vị có thể bạn chưa biết"]
    },
    {
        key: "hoat_hinh",
        title: "Hoạt Hình 3D / Tu Tiên",
        queries: ["hoạt hình 3d tu tiên thuyết minh", "hoạt hình ai trung quốc full", "anime vietsub trọn bộ"]
    },
    {
        key: "hai_huoc",
        title: "Hài Hước & Giải Trí",
        queries: ["video hài hước giải trí", "tiểu phẩm hài vui nhộn", "troll hài hước cười xỉu"]
    },
    {
        key: "the_thao",
        title: "Thể Thao & Bóng Đá",
        queries: ["highlight bóng đá mới nhất", "bóng đá ngoại hạng anh c1", "võ thuật mma thể thao"]
    },
    {
        key: "game_esports",
        title: "Game & Esports",
        queries: ["game esports highlight", "liên quân liên minh highlight", "review game hay pc mobile"]
    },
    {
        key: "am_thuc",
        title: "Ẩm Thực & Du Lịch",
        queries: ["ẩm thực đường phố việt nam", "nấu ăn ngon dễ làm", "review món ăn ngon du lịch"]
    },
    {
        key: "cong_nghe",
        title: "Công Nghệ & AI",
        queries: ["công nghệ AI mới nhất", "thủ thuật điện thoại máy tính", "review công nghệ xe hơi"]
    }
];

function findTopicByKey(key) {
    var i = 0;
    for (i = 0; i < FB_VIDEO_TOPICS.length; i++) {
        if (FB_VIDEO_TOPICS[i].key === key) return FB_VIDEO_TOPICS[i];
    }
    return null;
}

function getPreferredQuality() {
    try {
        if (typeof PREFERRED_QUALITY !== "undefined" && PREFERRED_QUALITY) {
            var q = String(PREFERRED_QUALITY).trim().toLowerCase();
            if (q === "hd" || q === "dash_best" || q === "sd") return q;
        }
    } catch (e) {}
    return "hd";
}

function isWebviewFallbackEnabled() {
    try {
        if (typeof WEBVIEW_FALLBACK !== "undefined" && WEBVIEW_FALLBACK !== null) {
            var v = String(WEBVIEW_FALLBACK).trim().toLowerCase();
            if (v === "false" || v === "0" || v === "off") return false;
        }
    } catch (e) {}
    return true;
}

function getAuthMode() {
    try {
        if (typeof AUTH_MODE !== "undefined" && AUTH_MODE) {
            var m = String(AUTH_MODE).trim().toLowerCase();
            if (m === "guest_first" || m === "webview_cookie" || m === "guest_only") return m;
        }
    } catch (e) {}
    return "guest_first";
}

function getBridgeUrl() {
    try {
        if (typeof BRIDGE_URL !== "undefined" && BRIDGE_URL) {
            var u = String(BRIDGE_URL).trim().replace(/\/+$/, "");
            if (u.indexOf("http://") === 0 || u.indexOf("https://") === 0) return u;
        }
    } catch (e) {}
    return "";
}

function getBridgeToken() {
    try {
        if (typeof BRIDGE_TOKEN !== "undefined" && BRIDGE_TOKEN) {
            return String(BRIDGE_TOKEN).trim();
        }
    } catch (e) {}
    return "";
}

function getVideoDocId() {
    try {
        if (typeof GRAPHQL_DOC_ID_VIDEO !== "undefined" && GRAPHQL_DOC_ID_VIDEO) {
            var id = String(GRAPHQL_DOC_ID_VIDEO).trim();
            if (/^\d+$/.test(id)) return id;
        }
    } catch (e) {}
    return FB_DEFAULT_DOC_ID_VIDEO;
}

function getSavedDocId() {
    try {
        if (typeof GRAPHQL_DOC_ID_SAVED !== "undefined" && GRAPHQL_DOC_ID_SAVED) {
            var id = String(GRAPHQL_DOC_ID_SAVED).trim();
            if (/^\d+$/.test(id)) return id;
        }
    } catch (e) {}
    return FB_DEFAULT_DOC_ID_SAVED;
}

function getWatchDocId() {
    try {
        if (typeof GRAPHQL_DOC_ID_WATCH !== "undefined" && GRAPHQL_DOC_ID_WATCH) {
            var id = String(GRAPHQL_DOC_ID_WATCH).trim();
            if (/^\d+$/.test(id)) return id;
        }
    } catch (e) {}
    return FB_DEFAULT_DOC_ID_WATCH;
}

function getSavedPagesList() {
    var out = [];
    try {
        if (typeof SAVED_PAGES !== "undefined" && SAVED_PAGES) {
            var raw = String(SAVED_PAGES).split(",");
            var i = 0;
            for (i = 0; i < raw.length; i++) {
                var item = raw[i].trim();
                if (!item) continue;
                if (item.indexOf("http") !== 0) {
                    if (item.indexOf("facebook.com") !== -1 || item.indexOf("fb.watch") !== -1) {
                        item = "https://" + item;
                    } else {
                        item = BASE_URL + "/" + item.replace(/^\/+/, "");
                        if (item.indexOf("/videos") === -1 && item.indexOf("/reels") === -1 && item.indexOf("/watch") === -1) {
                            item += "/videos";
                        }
                    }
                }
                out.push(item);
            }
        }
    } catch (e) {}
    return out;
}
