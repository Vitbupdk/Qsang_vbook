// config.js — Cau hinh chung va ham tien ich cho Tiem Truyen Chu VIP
var BASE_URL = "https://tiemtruyenchu.cloud";
var USER_COOKIE = "";
var USER_TOKEN = "";
var AUTO_UNLOCK_VIP = "true";

try {
    if (typeof DOMAIN !== "undefined" && DOMAIN) {
        BASE_URL = String(DOMAIN).replace(/\/+$/, "");
    }
} catch (e) {
}

try {
    if (typeof COOKIE !== "undefined" && COOKIE) {
        USER_COOKIE = String(COOKIE).trim();
    }
} catch (e) {
}

try {
    if (typeof TOKEN !== "undefined" && TOKEN) {
        USER_TOKEN = String(TOKEN).trim();
    }
} catch (e) {
}

try {
    if (typeof AUTO_UNLOCK !== "undefined" && AUTO_UNLOCK) {
        AUTO_UNLOCK_VIP = String(AUTO_UNLOCK).trim();
    }
} catch (e) {
}

// Bang map ten the loai hien thi -> slug API (17 the loai live xac minh 2027-01-02:
// 29.988 / 30.012 truyen). API /api/v1/stories chi nhan slug (cat=huyen-huyen);
// gui ten hien thi lowercase tra ve total 0.
var CATEGORY_SLUGS = {
    "huyền huyễn": "huyen-huyen",
    "hiện đại": "hien-dai",
    "đô thị": "do-thi",
    "cổ đại": "co-dai",
    "đồng nhân": "dong-nhan",
    "tiên hiệp": "tien-hiep",
    "khoa huyễn": "khoa-huyen",
    "võng du": "vong-du",
    "huyền nghi": "huyen-nghi",
    "tây huyễn": "tay-huyen",
    "dã sử": "da-su",
    "linh dị": "linh-di",
    "light novel": "light-novel",
    "võ hiệp": "vo-hiep",
    "tận thế": "tan-the",
    "cạnh kỹ": "canh-ky",
    "kiếm hiệp": "kiem-hiep"
};

function isArray(v) {
    return !!v && Object.prototype.toString.call(v) === "[object Array]";
}

function categorySlug(name) {
    if (!name) return "";
    var key = String(name).trim().toLowerCase();
    if (CATEGORY_SLUGS[key]) return CATEGORY_SLUGS[key];
    return "";
}

// Lay ten hien thi tu gia tri co the la chuoi hoac object (tranh "[object Object]").
function categoryName(v) {
    if (!v) return "";
    if (typeof v === "string") return v;
    if (typeof v === "object") {
        return v.name || v.title || v.slug || "";
    }
    return String(v);
}

function normalizeUrl(url) {
    if (!url) return BASE_URL;
    var s = String(url).trim();
    if (s.indexOf("http://") === 0 || s.indexOf("https://") === 0) {
        // Link cu luu duoi ten mien .com (da ngung hoat dong) thi chuyen ve .cloud.
        s = s.replace(/^https?:\/\/(www\.)?tiemtruyenchu\.(com|cloud)/i, BASE_URL);
        return s;
    }
    // Chuoi khong scheme nhung co host (vd. "tiemtruyenchu.cloud/truyen/100").
    if (/^(www\.)?tiemtruyenchu\.(com|cloud)(\/|$)/i.test(s)) {
        return normalizeUrl("https://" + s);
    }
    if (s.charAt(0) === "/") {
        return BASE_URL + s;
    }
    return BASE_URL + "/" + s;
}

function extractStoryId(url) {
    if (!url) return "";
    var s = String(url).trim();
    var m = s.match(/\/truyen\/(\d+)/i);
    if (m && m[1]) return m[1];
    m = s.match(/\/doc-truyen\/(\d+)/i);
    if (m && m[1]) return m[1];
    m = s.match(/[?&]story_id=(\d+)/i);
    if (m && m[1]) return m[1];
    m = s.match(/\/stories\/(\d+)/i);
    if (m && m[1]) return m[1];
    if (/^\d+$/.test(s)) return s;
    return "";
}

// Tach story id tu ca URL dang ID lan URL dang slug (/truyen/<slug>).
// Trang slug chi la interstitial (khong co noi dung) nhung chua deep link
// tiemtruyenchu://truyen/<id> va anh bia /stories/<id>/poster.jpg.
function resolveStoryId(url) {
    var id = extractStoryId(url);
    if (id) return id;
    if (!url) return "";
    var s = String(url).trim();
    if (/\/truyen\/[a-z]/i.test(s)) {
        try {
            var res = fetch(normalizeUrl(s), { headers: buildHeaders() });
            if (res && res.ok) {
                var html = res.text();
                if (html) {
                    var m = html.match(/tiemtruyenchu:\/\/truyen\/(\d+)/i);
                    if (m && m[1]) return m[1];
                    m = html.match(/\/stories\/(\d+)\/poster/i);
                    if (m && m[1]) return m[1];
                }
            }
        } catch (e) {
        }
    }
    return "";
}

function getSavedCookie() {
    if (USER_COOKIE) return USER_COOKIE;
    try {
        if (typeof localCookie !== "undefined" && localCookie && typeof localCookie.getCookie === "function") {
            var lc = localCookie.getCookie();
            if (lc && String(lc).trim()) return String(lc).trim();
        }
    } catch (e) {}
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            var c = localStorage.getItem("ttc_cookie");
            if (c) return String(c).trim();
        }
    } catch (e) {}
    return "";
}

function saveCookie(cookieStr) {
    if (!cookieStr) return;
    try {
        if (typeof localCookie !== "undefined" && localCookie && typeof localCookie.setCookie === "function") {
            localCookie.setCookie(cookieStr);
        }
    } catch (e) {}
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            localStorage.setItem("ttc_cookie", cookieStr);
        }
    } catch (e) {}
}

function getSavedToken() {
    if (USER_TOKEN) return USER_TOKEN;
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            var tk = localStorage.getItem("ttc_token");
            if (tk) return String(tk).trim();
            // Dự phòng: token JWT từng lưu bởi bản chính cũ (đăng nhập OTP
            // 2026-11-08 lưu vào ttc_jwt) — vẫn dùng được tới khi hết hạn.
            var jwt = localStorage.getItem("ttc_jwt");
            if (jwt) return String(jwt).trim();
        }
    } catch (e) {}
    return "";
}

function saveToken(tokenStr) {
    if (!tokenStr) return;
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            localStorage.setItem("ttc_token", tokenStr);
        }
    } catch (e) {}
}

function buildHeaders(extraCookie) {
    var headers = {
        "Accept": "application/json, text/html, */*;q=0.8",
        "Referer": BASE_URL + "/"
    };
    // Không đặt User-Agent cứng: dùng UA mặc định của runtime để cookie
    // cf_clearance của Cloudflare còn hiệu lực (quy tắc 10 — chưa có bằng
    // chứng site này yêu cầu UA Chrome cho API công khai; curl không UA vẫn
    // trả 200). Chỉ endpoint meta của Mobile API dùng UA okhttp riêng
    // (xem buildMetaHeaders bên dưới).
    var ck = extraCookie || getSavedCookie();
    if (ck) {
        headers["Cookie"] = ck;
    }
    var token = getSavedToken();
    if (token) {
        headers["Authorization"] = "Bearer " + token;
    }
    return headers;
}

// Header riêng cho endpoint meta của Mobile API: không gửi Cookie (cookie cũ
// xung đột với token mới gây 403), UA okhttp của app (endpoint meta trả 403
// với UA trình duyệt, chỉ trả 200 với UA okhttp — kiểm chứng live 2026-11-08
// trên nhánh v7-test). Chỉ dùng UA này cho lệnh meta, không xoay UA mặc định.
function buildMetaHeaders(token) {
    var headers = {
        "Accept": "application/json",
        "User-Agent": "okhttp/4.12.0"
    };
    if (token) headers["Authorization"] = "Bearer " + token;
    return headers;
}

// Lấy meta 1 chương theo luồng của app: GET /api/v1/stories/{id}/chapters/{n}
// + Bearer. Trả {ok, status, chapter, message}; chapter là
// {chapterNumber, title, canRead, isVip, vipToken?, content?}.
// Không auth/token hết hạn thì server trả 403/401 — chap.js tự fallback.
function fetchChapterMeta(storyId, chapNum, token) {
    var out = { ok: false, status: 0, chapter: null, message: "" };
    var res = null;
    try {
        res = fetch(BASE_URL + "/api/v1/stories/" + storyId + "/chapters/" + chapNum, {
            headers: buildMetaHeaders(token)
        });
    } catch (e) {
        out.message = "Không kết nối được máy chủ.";
        return out;
    }
    if (!res) {
        out.message = "Không kết nối được máy chủ.";
        return out;
    }
    out.status = res.status || 0;
    var json = null;
    try {
        json = res.json();
    } catch (eJ) {
        try {
            json = JSON.parse(res.text());
        } catch (eJ2) {
            json = null;
        }
    }
    if (json && typeof json === "object") {
        if (json.message) out.message = String(json.message);
        else if (json.error) out.message = String(json.error);
        var ch = json.chapter || (json.data && json.data.chapter) || null;
        if (ch && typeof ch === "object") out.chapter = ch;
        else if (json.canRead !== undefined || json.vipToken !== undefined || json.content !== undefined) out.chapter = json;
    }
    out.ok = !!res.ok && !!out.chapter;
    if (!out.ok && !out.message) out.message = "Không lấy được thông tin chương (HTTP " + out.status + ").";
    return out;
}

function fetchJson(url, extraCookie) {
    var target = normalizeUrl(url);
    var res = null;
    try {
        res = fetch(target, {
            headers: buildHeaders(extraCookie)
        });
    } catch (e) {
        return null;
    }
    if (!res || !res.ok) return null;
    try {
        return res.json();
    } catch (e) {
        try {
            return JSON.parse(res.text());
        } catch (e2) {
            return null;
        }
    }
}

// Go envelope boc data: API hien tra {items, totalPages} o top level,
// nhung van chap nhan ca dang {data: {items, totalPages}} va {data: [...]}.
function unwrapList(json) {
    var out = { items: null, totalPages: 1 };
    if (!json) return out;
    if (isArray(json.items)) {
        out.items = json.items;
        if (json.totalPages) out.totalPages = parseInt(json.totalPages, 10) || 1;
    } else if (json.data) {
        if (isArray(json.data.items)) {
            out.items = json.data.items;
            if (json.data.totalPages) out.totalPages = parseInt(json.data.totalPages, 10) || 1;
            else if (json.totalPages) out.totalPages = parseInt(json.totalPages, 10) || 1;
        } else if (isArray(json.data)) {
            out.items = json.data;
            if (json.totalPages) out.totalPages = parseInt(json.totalPages, 10) || 1;
        }
    }
    return out;
}

// Go envelope chi tiet: API tra {story, chapters, ...} o top level,
// chapters la mang THAT (khong nam trong story). Chap nhan ca dang
// {data: {story, chapters}} va story tran {id, title, chapters}.
function unwrapStory(json) {
    var out = { story: null, chapters: null };
    if (!json) return out;
    if (json.story && json.story.id) {
        out.story = json.story;
        if (isArray(json.chapters) && json.chapters.length) out.chapters = json.chapters;
    } else if (json.data && json.data.id) {
        out.story = json.data;
        if (isArray(json.data.chapters) && json.data.chapters.length) out.chapters = json.data.chapters;
        else if (isArray(json.chapters) && json.chapters.length) out.chapters = json.chapters;
    } else if (json.data && json.data.story && json.data.story.id) {
        out.story = json.data.story;
        if (isArray(json.data.chapters) && json.data.chapters.length) out.chapters = json.data.chapters;
    } else if (json.id && json.title) {
        out.story = json;
        if (isArray(json.chapters) && json.chapters.length) out.chapters = json.chapters;
    }
    return out;
}

// Trang interstitial "tai app" (HTML khi chua dang nhap): khong co noi dung
// that, chi co the <p class="hint">Tải ứng dụng Tiệm Truyện Chữ...</p>.
function isInterstitialDoc(doc) {
    if (!doc) return false;
    try {
        var t = doc.text();
        if (t && (t.indexOf("Tải ứng dụng Tiệm Truyện Chữ") !== -1 || t.indexOf("Đã cài app? Mở trong ứng dụng") !== -1)) {
            return true;
        }
        var og = doc.select("meta[property='og:description']").attr("content");
        if (og && og.indexOf("Tải ứng dụng") !== -1) return true;
    } catch (e) {
    }
    return false;
}

function cleanText(str) {
    if (!str) return "";
    return String(str).replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}
