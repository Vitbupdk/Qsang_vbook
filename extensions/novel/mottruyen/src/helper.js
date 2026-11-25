// helper.js — ham dung chung cho mottruyen.app (API + mapping + phong thu khoa).
// Nap sau file config.js, file config-helpers.js, file rate-limit.js o script goc.
// File nay duoc nap bang load() nen KHONG goi load() tai day.

function mtApiHeaders() {
    var origin = siteOrigin();
    return {
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
        "Origin": origin,
        "Referer": origin + "/"
    };
}

function mtFetchJson(url) {
    var host = pacedHostOf(url);
    var result = pacedFetch(url, {
        headers: mtApiHeaders(),
        referer: siteOrigin() + "/",
        minDelayMs: 500,
        maxDelayMs: 1200,
        maxRetries: 3
    });

    if (!result || !result.ok || !result.res) {
        if (result && (result.error === "cooldown" || result.status === 429 || result.status === 405)) {
            return {
                ok: false,
                status: result.status || 0,
                data: null,
                error: rateLimitErrorMessage("Mọt Truyện", host, result.cooldownRemainingMs)
            };
        }
        var errInfo = result && result.error ? result.error : "lỗi kết nối";
        return {
            ok: false,
            status: result ? (result.status || 0) : 0,
            data: null,
            error: "Không tải được dữ liệu từ Mọt Truyện (" + errInfo + ")."
        };
    }

    var raw = "";
    try {
        raw = String(result.res.text());
    } catch (e) {
        return {
            ok: false,
            status: result.status || 0,
            data: null,
            error: "Không đọc được phản hồi từ Mọt Truyện."
        };
    }

    try {
        var parsed = JSON.parse(raw);
        return { ok: true, status: result.status || 200, data: parsed, error: "" };
    } catch (e2) {
        return {
            ok: false,
            status: result.status || 0,
            data: null,
            error: "Phản hồi JSON từ Mọt Truyện không hợp lệ."
        };
    }
}

function mtCoverUrl(img) {
    if (!img) return "";
    var s = String(img).replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (s.charAt(0) === "/") return STATIC_BASE + s;
    return STATIC_BASE + "/" + s;
}

function mtStoryUrl(story) {
    var slug = (story && story.slug) ? String(story.slug) : "truyen";
    var id = (story && story.id !== undefined && story.id !== null) ? String(story.id) : "";
    return siteOrigin() + "/" + slug + "-" + id;
}

function mtStripQueryHash(url) {
    return String(url === undefined || url === null ? "" : url)
        .replace(/[?#].*$/, "")
        .replace(/\/+$/, "");
}

function mtExtractBookBaseUrl(url) {
    var clean = mtStripQueryHash(url).replace(/\/chuong-\d+.*$/i, "");
    return normalizeUrl(clean);
}

function mtExtractStoryId(url) {
    var base = mtStripQueryHash(url).replace(/\/chuong-\d+.*$/i, "");
    var m = base.match(/-(\d+)$/);
    if (m) return m[1];
    var m2 = base.match(/\/(\d+)$/);
    return m2 ? m2[1] : "";
}

function mtExtractQueryParam(url, key) {
    var s = String(url === undefined || url === null ? "" : url);
    var qIdx = s.indexOf("?");
    if (qIdx === -1) return "";
    var query = s.slice(qIdx + 1).split("#")[0];
    var pairs = query.split("&");
    var i = 0;
    for (i = 0; i < pairs.length; i++) {
        var eq = pairs[i].indexOf("=");
        var k = eq === -1 ? pairs[i] : pairs[i].slice(0, eq);
        if (k === key) {
            var val = eq === -1 ? "" : pairs[i].slice(eq + 1);
            try {
                return decodeURIComponent(val.replace(/\+/g, " "));
            } catch (e) {
                return val;
            }
        }
    }
    return "";
}

function mtExtractChapterRef(url) {
    var s = String(url === undefined || url === null ? "" : url);
    var locked = mtExtractQueryParam(s, "locked") === "1";
    var clean = mtStripQueryHash(s);
    var m = clean.match(/-(\d+)\/chuong-(\d+)$/i);
    if (m) {
        return { storyId: m[1], chapterNum: m[2], locked: locked };
    }
    var storyId = mtExtractStoryId(clean);
    var mc = clean.match(/\/chuong-(\d+)$/i);
    return {
        storyId: storyId,
        chapterNum: mc ? mc[1] : "",
        locked: locked
    };
}

function mtIsLocked(item) {
    if (!item) return false;
    if (item.lock === true) return true;
    if (typeof item.price === "number" && item.price > 0) return true;
    return false;
}

function mtCleanExcerpt(html) {
    if (!html) return "";
    var s = String(html)
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<\/p>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&#160;/gi, " ");
    var txt = cleanText(s);
    if (txt.length > 200) txt = txt.slice(0, 197) + "...";
    return txt;
}

function mtAuthorName(story) {
    if (!story) return "";
    if (story.author && story.author.name) return cleanText(story.author.name);
    if (story.authorForTranslate && story.authorForTranslate.name) return cleanText(story.authorForTranslate.name);
    return "";
}

function mtMapStoryItem(s) {
    if (!s || s.id === undefined || s.id === null || !s.name) return null;
    var author = mtAuthorName(s);
    var excerpt = mtCleanExcerpt(s.introduce);
    var descParts = [];
    if (author) descParts.push(author);
    if (excerpt) descParts.push(excerpt);

    var chapCount = s.chapterNew || s.countChapter || 0;
    var tag = "";
    if (s.finish === true) {
        tag = "Full";
    } else if (chapCount > 0) {
        tag = chapCount + " chương";
    }

    return {
        name: cleanText(s.name),
        cover: mtCoverUrl(s.image),
        link: mtStoryUrl(s),
        description: descParts.join(" — "),
        tag: tag,
        host: siteOrigin()
    };
}

function mtFormatChapterName(ch) {
    if (!ch) return "";
    var num = (ch.chapter !== undefined && ch.chapter !== null) ? String(ch.chapter) : "";
    var title = ch.chapterTitle ? cleanText(ch.chapterTitle) : "";
    if (title && /^(?:chương|chuong)\s+\d+/i.test(title)) {
        return title;
    }
    if (num && title) return "Chương " + num + ": " + title;
    if (num) return "Chương " + num;
    return title;
}

function mtBuildListUrl(input, pageZero, size) {
    var q = cleanText(input || "");
    if (q.indexOf("collection:") === 0) {
        var col = q.slice(11);
        if (col === "SEARCH") {
            return API_BASE + "/api/v1/story?collection=SEARCH&page=" + pageZero + "&size=" + size + "&categoryIds=&keyword=";
        }
        return API_BASE + "/api/v1/story?collection=" + encodeURIComponent(col) + "&page=" + pageZero + "&size=" + size;
    }
    if (q.indexOf("category:") === 0) {
        var catId = q.slice(9);
        return API_BASE + "/api/v1/story?collection=SEARCH&page=" + pageZero + "&size=" + size + "&categoryIds=" + encodeURIComponent(catId) + "&keyword=";
    }
    return API_BASE + "/api/v1/story?collection=SEARCH&page=" + pageZero + "&size=" + size + "&categoryIds=&keyword=" + encodeURIComponent(q);
}

function mtParseStoryList(payload, pageNum1Based, pageSize) {
    var rawList = [];
    var hasMeta = false;
    var totalPage = 0;
    var pageZero = pageNum1Based - 1;

    if (payload instanceof Array) {
        rawList = payload;
    } else if (payload && payload.data instanceof Array) {
        rawList = payload.data;
        if (payload.metaData && typeof payload.metaData.totalPage === "number") {
            hasMeta = true;
            totalPage = payload.metaData.totalPage;
        }
    }

    var items = [];
    var seen = {};
    var i = 0;
    for (i = 0; i < rawList.length; i++) {
        var item = mtMapStoryItem(rawList[i]);
        if (item && !seen[item.link]) {
            seen[item.link] = true;
            items.push(item);
        }
    }

    var hasNext = false;
    if (items.length > 0) {
        if (hasMeta) {
            hasNext = (pageZero + 1) < totalPage;
        } else {
            hasNext = rawList.length >= pageSize;
        }
    }

    return {
        items: items,
        next: hasNext ? String(pageNum1Based + 1) : ""
    };
}
