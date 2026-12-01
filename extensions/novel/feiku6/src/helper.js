// helper.js — ham dung chung cho feiku6.com (SSR HTML + catalog.js + getRanking).
// Nap sau config.js, config-helpers.js va rate-limit.js o script goc.
// File nay duoc nap bang load() nen KHONG goi load() tai day.

var FK_GENRE_SECTIONS = {
    "中文经典": true,
    "经典名著": true,
    "言情穿越": true,
    "悬疑推理": true,
    "影视原著": true,
    "金庸作品集": true
};

function fkFirst(els) {
    if (!els) return null;
    try {
        if (typeof els.size === "function") {
            return els.size() > 0 ? els.get(0) : null;
        }
    } catch (e) {
    }
    return null;
}

function fkResolveCover(raw) {
    if (!raw) return "";
    var s = String(raw).replace(/^\s+|\s+$/g, "");
    if (!s || s.indexOf("data:image") === 0) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (s.indexOf("//") === 0) return "https:" + s;
    if (s.charAt(0) === "/") return siteOrigin() + s;
    return siteOrigin() + "/" + s;
}

function fkImgSrc(imgEl) {
    if (!imgEl) return "";
    var orig = "";
    try {
        orig = fkResolveCover(imgEl.attr("data-original"));
    } catch (e) {
    }
    if (orig) return orig;
    try {
        return fkResolveCover(imgEl.attr("src"));
    } catch (e2) {
        return "";
    }
}

function fkExtractBurl(url) {
    var s = String(url === undefined || url === null ? "" : url);
    var m = s.match(/\/(?:book|read|files\/book\/scripts)\/([^\/?#]+?)(?:\.html|\/|$)/i);
    return m ? m[1] : "";
}

function fkFetchText(url, referer) {
    var host = pacedHostOf(url);
    var result = pacedFetch(url, {
        method: "GET",
        referer: referer || (siteOrigin() + "/"),
        headers: {
            "Accept": "text/html,application/javascript,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
        },
        minDelayMs: 500,
        maxDelayMs: 1200,
        maxRetries: 2
    });

    if (!result || !result.ok || !result.res) {
        if (result && (result.error === "cooldown" || result.status === 429 || result.status === 405)) {
            return {
                ok: false,
                status: result.status || 0,
                text: "",
                error: rateLimitErrorMessage("飞库文学网", host, result.cooldownRemainingMs)
            };
        }
        var errInfo = result && result.error ? result.error : "lỗi kết nối";
        return {
            ok: false,
            status: result ? (result.status || 0) : 0,
            text: "",
            error: "Không tải được dữ liệu từ feiku6.com (" + errInfo + ")."
        };
    }

    var text = "";
    try {
        text = String(result.res.text());
    } catch (e) {
        return {
            ok: false,
            status: result.status || 0,
            text: "",
            error: "Không đọc được nội dung phản hồi từ feiku6.com."
        };
    }

    return { ok: true, status: result.status || 200, text: text, error: "" };
}

function fkFetchHtml(url, referer) {
    var host = pacedHostOf(url);
    var result = pacedFetch(url, {
        method: "GET",
        referer: referer || (siteOrigin() + "/"),
        headers: {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
        },
        minDelayMs: 500,
        maxDelayMs: 1200,
        maxRetries: 2
    });

    if (!result || !result.ok || !result.res) {
        if (result && (result.error === "cooldown" || result.status === 429 || result.status === 405)) {
            return {
                ok: false,
                status: result.status || 0,
                doc: null,
                error: rateLimitErrorMessage("飞库文学网", host, result.cooldownRemainingMs)
            };
        }
        var errInfo = result && result.error ? result.error : "lỗi kết nối";
        return {
            ok: false,
            status: result ? (result.status || 0) : 0,
            doc: null,
            error: "Không tải được trang từ feiku6.com (" + errInfo + ")."
        };
    }

    var doc = null;
    try {
        doc = result.res.html();
    } catch (e) {
        doc = null;
    }
    if (!doc) {
        return {
            ok: false,
            status: result.status || 0,
            doc: null,
            error: "Không phân tích được HTML từ feiku6.com."
        };
    }
    return { ok: true, status: result.status || 200, doc: doc, error: "" };
}

function fkParseBookCard(liEl) {
    if (!liEl) return null;
    var aEl = fkFirst(liEl.select('a[href*="/book/"]'));
    if (!aEl) return null;
    var href = String(aEl.attr("href") || "");
    if (!href) return null;
    var link = absUrl(href);

    var name = "";
    var titleEl = fkFirst(liEl.select("h3.hom-h3, h3.hom-h2, h3"));
    if (titleEl) name = cleanText(titleEl.text());
    var imgEl = fkFirst(liEl.select("img"));
    if (!name && imgEl) name = cleanText(imgEl.attr("alt"));
    if (!name) return null;

    var cover = fkImgSrc(imgEl);
    var authorEl = fkFirst(liEl.select("span._type, span.c_small"));
    var author = authorEl ? cleanText(authorEl.text()) : "";
    var descEl = fkFirst(liEl.select("p.g_ells"));
    var blurb = descEl ? cleanText(descEl.text()) : "";
    var desc = author;
    if (blurb) {
        if (blurb.length > 90) blurb = blurb.slice(0, 90) + "...";
        desc = desc ? (desc + " · " + blurb) : blurb;
    }

    return {
        name: name,
        link: link,
        cover: cover,
        description: desc,
        host: siteOrigin()
    };
}

function fkParseUpdateRows(tableEl) {
    var items = [];
    if (!tableEl) return items;
    var rows = tableEl.select("tbody tr");
    var i = 0;
    for (i = 0; i < rows.size(); i++) {
        var tr = rows.get(i);
        var titEl = fkFirst(tr.select('a._tit[href*="/book/"]'));
        if (!titEl) continue;
        var href = String(titEl.attr("href") || "");
        var name = cleanText(titEl.text()) || cleanText(titEl.attr("title"));
        if (!href || !name) continue;

        var catEl = fkFirst(tr.select("td._f a"));
        var authEl = fkFirst(tr.select("td._au span._aut, td._au a"));
        var relEl = fkFirst(tr.select("td._re a._rel"));

        var parts = [];
        if (authEl && cleanText(authEl.text())) parts.push(cleanText(authEl.text()));
        if (catEl && cleanText(catEl.text())) parts.push(cleanText(catEl.text()));
        if (relEl && cleanText(relEl.text())) parts.push(cleanText(relEl.text()));

        items.push({
            name: name,
            link: absUrl(href),
            cover: "",
            description: parts.join(" · "),
            host: siteOrigin()
        });
    }
    return items;
}

function fkMergeItem(list, seenIndex, item) {
    if (!item || !item.link || !item.name) return;
    if (seenIndex[item.link] !== undefined) {
        var idx = seenIndex[item.link];
        if (!list[idx].cover && item.cover) list[idx].cover = item.cover;
        if ((!list[idx].description || list[idx].description.length < item.description.length) && item.description) {
            list[idx].description = item.description;
        }
        return;
    }
    seenIndex[item.link] = list.length;
    list.push(item);
}

function fkParseHomeSection(doc, sectionTitle) {
    var items = [];
    var seenIndex = {};
    if (!doc) return items;

    var nodes = doc.select("h2.hom-h1, ul.hom-books, table.m-update");
    var currentSection = "";
    var i = 0;
    for (i = 0; i < nodes.size(); i++) {
        var node = nodes.get(i);
        // KHONG dung node.tagName(): runtime vBook khong co ham nay (TypeError, code 403).
        // Doan loai nut bang class (selector da gioi han dung 1 class moi loai).
        var cls = " " + String(node.attr("class") || "") + " ";
        var isH2 = cls.indexOf(" hom-h1 ") !== -1;
        var isUl = cls.indexOf(" hom-books ") !== -1;
        var isTable = cls.indexOf(" m-update ") !== -1;
        if (isH2) {
            currentSection = cleanText(node.text());
            continue;
        }
        if (sectionTitle && currentSection !== sectionTitle) continue;
        if (isUl) {
            var lis = node.select("li");
            var j = 0;
            for (j = 0; j < lis.size(); j++) {
                fkMergeItem(items, seenIndex, fkParseBookCard(lis.get(j)));
            }
        } else if (isTable) {
            var rowItems = fkParseUpdateRows(node);
            var k = 0;
            for (k = 0; k < rowItems.length; k++) {
                fkMergeItem(items, seenIndex, rowItems[k]);
            }
        }
    }
    return items;
}

function fkFetchRanking(rankType) {
    var type = String(rankType || "sum");
    var url = siteOrigin() + "/api/book/getRanking";
    var host = pacedHostOf(url);
    var attempt = 0;

    for (attempt = 0; attempt < 2; attempt++) {
        var res = pacedFetch(url, {
            method: "POST",
            referer: siteOrigin() + "/top-" + type + ".html",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                "X-Requested-With": "XMLHttpRequest",
                "Origin": siteOrigin(),
                "Accept": "application/json, text/javascript, */*; q=0.01"
            },
            body: "type=" + encodeURIComponent(type),
            minDelayMs: 600,
            maxDelayMs: 1200,
            maxRetries: 2
        });

        if (!res || !res.ok || !res.res) {
            if (res && (res.error === "cooldown" || res.status === 429 || res.status === 405)) {
                return {
                    ok: false,
                    items: [],
                    error: rateLimitErrorMessage("飞库文学网", host, res.cooldownRemainingMs)
                };
            }
            var errInfo = res && res.error ? res.error : "lỗi kết nối";
            return {
                ok: false,
                items: [],
                error: "Không tải được bảng xếp hạng từ feiku6.com (" + errInfo + ")."
            };
        }

        var json = null;
        try {
            json = JSON.parse(String(res.res.text()));
        } catch (e) {
            return { ok: false, items: [], error: "Phản hồi JSON bảng xếp hạng không hợp lệ." };
        }

        if (json && json.code === 0 && json.data && json.data.bookList instanceof Array) {
            var list = json.data.bookList;
            var out = [];
            var seen = {};
            var i = 0;
            for (i = 0; i < list.length; i++) {
                var b = list[i];
                if (!b || !b.bUrl || !b.bName) continue;
                var link = siteOrigin() + "/book/" + String(b.bUrl) + ".html";
                if (seen[link]) continue;
                seen[link] = true;

                var desc = b.aName ? cleanText(b.aName) : "";
                if (b.bDesc) {
                    var bDesc = cleanText(b.bDesc);
                    if (bDesc.length > 90) bDesc = bDesc.slice(0, 90) + "...";
                    desc = desc ? (desc + " · " + bDesc) : bDesc;
                }
                out.push({
                    name: cleanText(b.bName),
                    link: link,
                    cover: fkResolveCover(b.bImg),
                    description: desc,
                    host: siteOrigin()
                });
            }
            return { ok: true, items: out, error: "" };
        }

        var msg = json && json.msg ? String(json.msg) : "lỗi API";
        if (attempt === 0 && (msg.indexOf("频繁") !== -1 || msg.indexOf("5秒") !== -1)) {
            rlSleepMs(5500);
            continue;
        }
        return {
            ok: false,
            items: [],
            error: "API xếp hạng feiku6.com trả lỗi: " + msg
        };
    }

    return { ok: false, items: [], error: "Không lấy được bảng xếp hạng feiku6.com." };
}
