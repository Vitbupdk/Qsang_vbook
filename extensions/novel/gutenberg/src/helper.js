// helper.js - tien ich HTML/CSS selector & pacing cho Project Gutenberg.
// Nap sau file config.js va file rate-limit.js, khong nap de quy.
function cleanText(str) {
    if (str === null || str === undefined) return "";
    return String(str).replace(/[\u00a0\s]+/g, " ").replace(/^\s+|\s+$/g, "");
}
function stripSlash(u) { return String(u || "").replace(/\/+$/, ""); }
function stripTags(html) {
    return cleanText(String(html || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "));
}
function safeRemove(els) {
    if (!els) return;
    try { els.remove(); } catch (e) {
        try { for (var i = els.size() - 1; i >= 0; i--) els.get(i).remove(); } catch (e2) {}
    }
}
function absUrl(href, base) {
    var h = String(href || "").replace(/^\s+|\s+$/g, "");
    if (!h) return "";
    if (/^https?:\/\//i.test(h)) return h;
    if (h.indexOf("//") === 0) return "https:" + h;
    var root = stripSlash(BASE_URL);
    if (h.indexOf("/") === 0) return root + h;
    return stripSlash(base || root) + "/" + h.replace(/^\.\//, "");
}
function normalizeUrl(url) {
    var u = String(url || "").replace(/^\s+|\s+$/g, "");
    if (!u) return "";
    var base = stripSlash(BASE_URL);
    if (u.indexOf("/") === 0) return base + u;
    if (/^https?:\/\/(www\.)?gutenberg\.org(\/|$)/i.test(u)) return u.replace(/^https?:\/\/[^\/]+/i, base);
    for (var i = 0; i < MIRROR_LIST.length; i++) {
        if (u.indexOf(MIRROR_LIST[i]) === 0) return base + u.substring(MIRROR_LIST[i].length);
    }
    return u;
}
function extractBookId(url) {
    var s = String(url || "");
    var m = s.match(/\/ebooks\/(\d+)/) || s.match(/\/cache\/epub\/(\d+)/) || s.match(/\/files\/(\d+)/);
    return m ? m[1] : "";
}
function bookCoverUrl(src) {
    var s = String(src || "").replace(/^\s+|\s+$/g, "");
    if (!s || s.indexOf("data:") === 0) return "";
    return absUrl(s.replace(/\.cover\.small\./i, ".cover.medium."));
}
function setQueryParam(url, key, val) {
    var parts = String(url).split("#");
    var base = parts[0];
    var re = new RegExp("([?&])" + key + "=[^&]*");
    if (re.test(base)) base = base.replace(re, "$1" + key + "=" + encodeURIComponent(val));
    else base += (base.indexOf("?") !== -1 ? "&" : "?") + key + "=" + encodeURIComponent(val);
    return parts.length > 1 ? base + "#" + parts.slice(1).join("#") : base;
}
function isCfTitle(doc) {
    if (!doc) return true;
    var t = "";
    try { t = String(doc.select("title").text()); } catch (e) { t = ""; }
    return /just a moment/i.test(t) || t.indexOf("Chờ một chút") !== -1 || t.indexOf("Attention Required") !== -1;
}
function fetchPaced(url, wantText) {
    var targets = [url];
    for (var i = 0; i < MIRROR_LIST.length; i++) {
        var mr = stripSlash(MIRROR_LIST[i]);
        if (mr) targets.push(url.replace(/^https?:\/\/[^\/]+/i, mr));
    }
    var lastStatus = 0;
    for (var t = 0; t < targets.length; t++) {
        var target = targets[t];
        var pf = pacedFetch(target, {
            minDelayMs: 600, maxDelayMs: 1200, maxRetries: 3,
            headers: { "Accept-Language": "en-US,en;q=0.9,vi;q=0.8" }
        });
        if (!pf.ok) {
            if (pf.error === "cooldown" || pf.status === 405 || pf.status === 429) {
                return { ok: false, status: pf.status, rateLimited: true, error: rateLimitErrorMessage("Project Gutenberg", pacedHostOf(target), pf.cooldownRemainingMs) };
            }
            lastStatus = pf.status || 0;
            continue;
        }
        var mitigated = null;
        try { mitigated = pf.headers ? (pf.headers["cf-mitigated"] || pf.headers["Cf-Mitigated"]) : null; } catch (e0) {}
        if (mitigated && String(mitigated).toLowerCase().indexOf("challenge") !== -1) {
            return { ok: false, status: pf.status, error: "Project Gutenberg đang yêu cầu xác minh trình duyệt: " + target };
        }
        if (wantText) {
            try { return { ok: true, status: pf.status, text: String(pf.res.text()), url: target }; } catch (e1) { continue; }
        }
        var doc = null;
        try { doc = pf.res.html(); } catch (e2) { doc = null; }
        if (doc && !isCfTitle(doc)) {
            if (t > 0) BASE_URL = stripSlash(MIRROR_LIST[t - 1]);
            return { ok: true, status: pf.status, doc: doc, url: target };
        }
    }
    return { ok: false, status: lastStatus, error: "Không tải được trang từ Project Gutenberg (HTTP " + lastStatus + "): " + url };
}
function parseBookList(doc) {
    var items = [], seen = {}, host = stripSlash(BASE_URL);
    var rows = doc.select("li.booklink");
    for (var i = 0; i < rows.size(); i++) {
        var li = rows.get(i);
        var a = li.select("a.link").first() || li.select("a").first();
        if (!a) continue;
        var id = extractBookId(a.attr("href"));
        if (!id) continue;
        var link = host + "/ebooks/" + id;
        if (seen[link]) continue;
        var tEl = li.select(".title").first();
        var name = cleanText(tEl ? tEl.text() : a.text());
        if (!name) continue;
        var sEl = li.select(".subtitle").first();
        var eEl = li.select(".extra").first();
        var sub = sEl ? cleanText(sEl.text()) : "";
        var extra = eEl ? cleanText(eEl.text()) : "";
        var img = li.select("img.cover-thumb").first() || li.select("img").first();
        seen[link] = true;
        items.push({ name: name, link: link, host: host, cover: img ? bookCoverUrl(img.attr("src")) : "", description: sub && extra ? (sub + " - " + extra) : (sub || extra) });
    }
    if (items.length > 0) return items;
    var anchors = doc.select("#content a, .page_content a, ol li a");
    for (var j = 0; j < anchors.size(); j++) {
        var el = anchors.get(j);
        var m = String(el.attr("href") || "").match(/^(?:https?:\/\/[^\/]+)?\/ebooks\/(\d+)\/?$/i);
        if (!m) continue;
        var l2 = host + "/ebooks/" + m[1];
        var n2 = cleanText(el.text());
        if (!n2 || seen[l2]) continue;
        seen[l2] = true;
        items.push({ name: n2, link: l2, host: host, cover: "", description: "" });
    }
    return items;
}
function hasNextSearchPage(doc, currentStart, itemCount) {
    if (itemCount < 25) return false;
    var links = doc.select("a[href*='start_index=']");
    for (var i = 0; i < links.size(); i++) {
        var m = String(links.get(i).attr("href")).match(/start_index=(\d+)/);
        if (m && parseInt(m[1], 10) > currentStart) return true;
    }
    var rel = doc.select("link[rel='next']").first();
    if (rel) {
        var rm = String(rel.attr("href")).match(/start_index=(\d+)/);
        if (rm && parseInt(rm[1], 10) > currentStart) return true;
    }
    return false;
}
function decodeTitle(html) {
    var s = String(html || "")
        .replace(/<(span|a)[^>]*class=["'][^"']*pagenum[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, " ")
        .replace(/<br\s*\/?>/gi, " ");
    var t = "";
    try {
        var frag = Html.parse(s);
        safeRemove(frag.select(".pagenum"));
        t = cleanText(frag.text());
    } catch (e) { t = stripTags(s); }
    return t.length > 140 ? t.substring(0, 140) : t;
}
function headingText(el) {
    if (!el) return "";
    try { return decodeTitle(el.html()); } catch (e) {
        var t = cleanText(el.text());
        return t.length > 140 ? t.substring(0, 140) : t;
    }
}
function isTocBlock(title, el, fullTxt) {
    if (!/^(table of )?contents$/i.test(title)) return false;
    var links = el.select("a[href^='#']");
    if (links.size() < 3) return false;
    if (el.select("p").size() <= 1) return true;
    var totalLen = fullTxt ? fullTxt.length : cleanText(el.text()).length;
    return totalLen > 0 && cleanText(links.text()).length * 2 >= totalLen;
}
function selectTopBlocks(body, sel, nestedSel, minLen, prefix) {
    var list = body.select(sel), nested = body.select(nestedSel), skip = {}, hasNested = nested.size() > 0;
    for (var n = 0; n < nested.size(); n++) {
        var nt = cleanText(nested.get(n).text());
        var nkey = nt.length + ":" + nt.substring(0, 80);
        skip[nkey] = (skip[nkey] || 0) + 1;
    }
    var out = [];
    for (var i = 0; i < list.size(); i++) {
        var el = list.get(i);
        var eid = String(el.attr("id") || "").toLowerCase();
        var ecls = String(el.attr("class") || "").toLowerCase();
        if (eid === "pg-header" || eid === "pg-footer" || ecls.indexOf("pg-boilerplate") !== -1) continue;
        var txt = cleanText(el.text());
        if (txt.length < minLen) continue;
        if (hasNested) {
            var key = txt.length + ":" + txt.substring(0, 80);
            if (skip[key] > 0) { skip[key]--; continue; }
        }
        var h = el.select("h1, h2, h3, h4").first();
        if (h && txt.length - cleanText(h.text()).length < 20) continue;
        var name = headingText(h) || (prefix + " " + (out.length + 1));
        if (isTocBlock(name, el, txt)) continue;
        out.push({ name: name, el: el });
    }
    return out;
}
function splitHtmlByHeading(bodyHtml, tag) {
    var re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tag + ">", "gi");
    var hits = [], m = null;
    while ((m = re.exec(bodyHtml)) !== null) {
        hits.push({ start: m.index, end: re.lastIndex, title: decodeTitle(m[1]) });
    }
    if (hits.length < 2) return [];
    var raw = [], cur = null, pre = bodyHtml.substring(0, hits[0].start);
    if (stripTags(pre).length >= 300) raw.push({ name: "Opening", html: pre, bodyLen: 999 });
    for (var i = 0; i < hits.length; i++) {
        var nextStart = (i + 1 < hits.length) ? hits[i + 1].start : bodyHtml.length;
        var seg = bodyHtml.substring(hits[i].start, nextStart);
        var afterLen = stripTags(bodyHtml.substring(hits[i].end, nextStart)).length;
        if (!hits[i].title) { if (cur) cur.html += seg; continue; }
        if (cur && cur.bodyLen === 0) { cur.name += " - " + hits[i].title; cur.html += seg; cur.bodyLen += afterLen; }
        else { cur = { name: hits[i].title, html: seg, bodyLen: afterLen }; raw.push(cur); }
    }
    var out = [];
    for (var k = 0; k < raw.length; k++) {
        if (raw[k].bodyLen >= 20 && !/^(table of )?contents$/i.test(raw[k].name)) out.push({ name: raw[k].name, html: raw[k].html });
    }
    return out;
}
function extractHtmlChapters(doc) {
    safeRemove(doc.select("#pg-header, #pg-footer, .pg-boilerplate, script, style, noscript"));
    var body = doc.select("body").first() || doc;
    var dOut = selectTopBlocks(body, "div.chapter", "div.chapter div.chapter", 30, "Chapter");
    if (dOut.length >= 2) return { mode: "div", items: dOut };
    var sOut = selectTopBlocks(body, "section, div.section", "section section, section div.section, div.section section, div.section div.section", 40, "Section");
    if (sOut.length >= 2) return { mode: "sec", items: sOut };
    var bodyHtml = String(body.html()).replace(/<section[^>]*id=["']pg-(?:header|footer)["'][^>]*>[\s\S]*?<\/section>/gi, "");
    var tags = ["h2", "h3", "h1"];
    for (var ti = 0; ti < tags.length; ti++) {
        var hOut = splitHtmlByHeading(bodyHtml, tags[ti]);
        if (hOut.length >= 2 && hOut.length <= 500) return { mode: tags[ti], items: hOut };
    }
    if (stripTags(bodyHtml).length <= 25000) return { mode: "full", items: [{ name: "Full Text", html: bodyHtml }] };
    var blocks = bodyHtml.split(/<\/p>/i), chunks = [], buf = [], bLen = 0;
    for (var c = 0; c < blocks.length; c++) {
        var part = blocks[c] + (c < blocks.length - 1 ? "</p>" : "");
        buf.push(part);
        bLen += stripTags(part).length;
        if (bLen >= 18000) { chunks.push({ name: "Part " + (chunks.length + 1), html: buf.join("") }); buf = []; bLen = 0; }
    }
    if (buf.length > 0 && stripTags(buf.join("")).length > 0) chunks.push({ name: "Part " + (chunks.length + 1), html: buf.join("") });
    return { mode: "chunk", items: chunks.length > 0 ? chunks : [{ name: "Full Text", html: bodyHtml }] };
}
function extractTxtChapters(raw) {
    var txt = String(raw || "");
    var sm = txt.match(/\*\*\*\s*START OF (?:THE |THIS )?PROJECT GUTENBERG[^\r\n]*\*\*\*/i);
    if (sm) txt = txt.substring(sm.index + sm[0].length);
    var em = txt.match(/\*\*\*\s*END OF (?:THE |THIS )?PROJECT GUTENBERG[^\r\n]*\*\*\*/i);
    if (em) txt = txt.substring(0, em.index);
    var paras = txt.split(/\r?\n\s*\r?\n+/), parts = [], buf = [], len = 0;
    for (var i = 0; i < paras.length; i++) {
        var p = cleanText(paras[i]);
        if (!p) continue;
        buf.push("<p>" + p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</p>");
        len += p.length;
        if (len >= 18000) { parts.push({ name: "Part " + (parts.length + 1), html: buf.join("\n") }); buf = []; len = 0; }
    }
    if (buf.length > 0) parts.push({ name: "Part " + (parts.length + 1), html: buf.join("\n") });
    return parts;
}
