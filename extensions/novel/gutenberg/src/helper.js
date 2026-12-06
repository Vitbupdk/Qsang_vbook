// helper.js — ham dung chung cua extension Project Gutenberg.
//
// File nay duoc nap boi cac script can no (viet o dau file script, sau
// file config.js va cac file lib). File duoc nap KHONG duoc nap them file
// khac, nen moi ham o day chi dung ham/bien da co tu config.js,
// config-helpers.js, fetch-helpers.js, rate-limit.js, safe-first.js.
//
// Cac ham chinh:
//   parseBookList(doc) / parseTopList(doc) — dong sach tu trang danh sach
//   nextStartIndex(doc) — token trang ke (start_index) cua Gutenberg
//   fetchTxt(id) — tai ban text .txt.utf-8 (co pacing + retry)
//   splitChapters(text) — tach ban text thanh cac chuong theo tieu de
//     CHAPTER / Chapter (kiem chung live 2026-12-05 tren Pride and
//     Prejudice #1342: 61 chuong, tieu de dang "CHAPTER II.")
//   chapterHtml(body) — text tho -> HTML <p> cho trinh doc
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.

// Giai ma cac HTML entity pho bien trong tieu de/mo ta lay tu thuoc tinh HTML.
function htmlDecode(s) {
    var text = String(s === undefined || s === null ? "" : s);
    var map = {
        "&amp;": "&",
        "&lt;": "<",
        "&gt;": ">",
        "&quot;": '"',
        "&#39;": "'",
        "&apos;": "'",
        "&nbsp;": " ",
        "&mdash;": "\u2014",
        "&ndash;": "\u2013",
        "&lsquo;": "\u2018",
        "&rsquo;": "\u2019",
        "&ldquo;": "\u201c",
        "&rdquo;": "\u201d",
        "&hellip;": "\u2026",
        "&laquo;": "\u00ab",
        "&raquo;": "\u00bb",
        "&sect;": "\u00a7",
        "&copy;": "\u00a9",
        "&bull;": "\u2022",
        "&dagger;": "\u2020",
        "&Dagger;": "\u2021",
        "&permil;": "\u2030",
        "&prime;": "\u2032",
        "&Prime;": "\u2033",
        "&eacute;": "\u00e9",
        "&egrave;": "\u00e8",
        "&ecirc;": "\u00ea",
        "&euml;": "\u00eb",
        "&agrave;": "\u00e0",
        "&aacute;": "\u00e1",
        "&acirc;": "\u00e2",
        "&auml;": "\u00e4",
        "&ouml;": "\u00f6",
        "&uuml;": "\u00fc",
        "&ccedil;": "\u00e7",
        "&ntilde;": "\u00f1",
        "&iexcl;": "\u00a1",
        "&iquest;": "\u00bf",
        "&szlig;": "\u00df",
        "&aring;": "\u00e5",
        "&oslash;": "\u00f8",
        "&aelig;": "\u00e6",
        "&oe;": "\u0153"
    };
    var key = "";
    for (key in map) {
        text = text.split(key).join(map[key]);
    }
    text = text.replace(/&#(\d+);/g, function (m, code) {
        return String.fromCharCode(parseInt(code, 10));
    });
    text = text.replace(/&#x([0-9a-fA-F]+);/g, function (m, code) {
        return String.fromCharCode(parseInt(code, 16));
    });
    return text;
}

// Escape text tho thanh HTML an toan (dung khi bien ban text thanh <p>).
function htmlEscape(s) {
    return String(s === undefined || s === null ? "" : s)
        .split("&").join("&amp;")
        .split("<").join("&lt;")
        .split(">").join("&gt;")
        .split('"').join("&quot;");
}

// Parser MỘT trang danh sach Gutenberg (ket qua tim kiem, sap xep theo
// luot tai / ngay phat hanh / ten, bookshelf): moi dong la
// li.booklink > a.link[href=/ebooks/<so>] (cover img.cover-thumb,
// ten .title, tac gia .subtitle, luot tai .extra).
function parseBookList(doc) {
    var items = [];
    var seen = {};
    doc.select("li.booklink").forEach(function (el) {
        var a = safeFirst(el.select("a.link"));
        if (!a) return;
        var link = absUrl(a.attr("href"));
        if (!link || seen[link]) return;
        var name = cleanText(el.select(".title").text());
        if (!name) return;
        var author = cleanText(el.select(".subtitle").text());
        var extra = cleanText(el.select(".extra").text());
        var img = safeFirst(el.select("img.cover-thumb"));
        var cover = img ? absUrl(img.attr("src")) : "";
        seen[link] = true;
        items.push({
            name: htmlDecode(name),
            cover: cover,
            link: link,
            description: author,
            tag: extra,
            host: siteOrigin()
        });
    });
    return items;
}

// Du phong cho trang /browse/scores/top (Top 100): danh sach la ol > li >
// a[href=/ebooks/<so>] voi text dang "Ten sach by Tac gia (so luot tai)".
function parseTopList(doc) {
    var items = [];
    var seen = {};
    var ol = safeFirst(doc.select("ol"));
    if (!ol) return items;
    ol.select("li a").forEach(function (a) {
        var href = a.attr("href");
        if (!href || href.indexOf("/ebooks/") !== 0) return;
        var link = absUrl(href);
        if (!link || seen[link]) return;
        var text = cleanText(a.text());
        var m = text.match(/^(.*) by (.*) \((\d+)\)$/);
        var name = m ? m[1] : text;
        if (!name) return;
        seen[link] = true;
        items.push({
            name: htmlDecode(name),
            cover: "",
            link: link,
            description: m ? m[2] : "",
            tag: m ? m[3] + " lượt tải" : "",
            host: siteOrigin()
        });
    });
    return items;
}

// Token trang ke cua Gutenberg: gia tri start_index trong <link rel="next">
// o <head> (25 ket qua/trang). Du phong: tinh tu meta totalResults /
// startIndex / itemsPerPage khi khong co link next.
function nextStartIndex(doc) {
    var link = safeFirst(doc.select('link[rel="next"]'));
    if (link) {
        var m = String(link.attr("href")).match(/start_index=(\d+)/);
        if (m) return m[1];
    }
    var totalEl = safeFirst(doc.select('meta[name="totalResults"]'));
    var startEl = safeFirst(doc.select('meta[name="startIndex"]'));
    var perEl = safeFirst(doc.select('meta[name="itemsPerPage"]'));
    if (totalEl && startEl && perEl) {
        var total = parseInt(totalEl.attr("content"), 10);
        var start = parseInt(startEl.attr("content"), 10);
        var per = parseInt(perEl.attr("content"), 10);
        if (!isNaN(total) && !isNaN(start) && !isNaN(per) && per > 0) {
            if (start + per <= total) return String(start + per);
        }
    }
    return "";
}

// Tai ban text cua mot sach (co pacing + retry qua pacedFetch, timeout 30s).
// Tra ve { ok: true, text } hoac { ok: false, status, error }.
function fetchTxt(id) {
    var url = txtUrl(id);
    var r = pacedFetch(url, { timeout: 30000 });
    if (!r || !r.ok || !r.res) {
        var status = r ? r.status : 0;
        var err = (r && r.error) ? r.error : "network error";
        if (status === 404) {
            return { ok: false, status: 404, error: "Sách này không có bản text trên Gutenberg (HTTP 404): " + url };
        }
        if (status === 429 || status === 405) {
            return { ok: false, status: status, error: rateLimitErrorMessage("gutenberg.org", "www.gutenberg.org", (r && r.cooldownRemainingMs) || 0) };
        }
        return { ok: false, status: status, error: "Không tải được bản text (HTTP " + status + ", " + err + "): " + url };
    }
    var text = "";
    try {
        text = r.res.text();
    } catch (e) {
        return { ok: false, status: 0, error: "Không đọc được nội dung bản text: " + url };
    }
    if (!text) return { ok: false, status: 0, error: "Bản text rỗng: " + url };
    return { ok: true, text: text };
}

// Tim cac tieu de chuong trong ban text theo mot pattern (regex /gm).
// Tra ve mang { index, title } (index = vi tri bat dau dong tieu de).
function findHeadings(text, re) {
    var out = [];
    var m = null;
    re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
        var title = cleanText(m[0]);
        if (title.length > 150) title = title.slice(0, 150);
        out.push({ index: m.index, title: title });
        if (m[0].length === 0) re.lastIndex++;
    }
    return out;
}

// Rut so chuong (so La Ma hoac so thuong) tu tieu de chuong, dung de
// nhan dien 2 dong tieu de trung nhau (caption minh hoa + tieu de that).
function chapterKey(title) {
    var m = String(title || "").match(/(?:CHAPTER|Chapter)\s+([IVXLCDM]+|\d+)/);
    return m ? m[1] : "";
}

// Gop cac tieu de CHAPTER hoa voi cac tieu de Chapter chu thuong (mot so
// sach dung ca hai dang: Pride and Prejudice #1342 dung "Chapter I.]" va
// "Chapter XLVI." cho chuong 1 va 46, cac chuong con lai dung "CHAPTER").
// Sap xep theo vi tri; neu tieu de chu thuong va tieu de hoa cung so
// chuong nam trong 3000 ky tu (caption minh hoa nam ngay truoc tieu de
// that) thi bo tieu de chu thuong.
function mergeChapters(upper, mixed) {
    var all = upper.concat(mixed);
    all.sort(function (a, b) { return a.index - b.index; });
    var out = [];
    var i = 0;
    var j = 0;
    for (i = 0; i < all.length; i++) {
        var cur = all[i];
        var drop = false;
        for (j = 0; j < out.length; j++) {
            var prev = out[j];
            if (Math.abs(cur.index - prev.index) < 3000 &&
                chapterKey(cur.title) && chapterKey(cur.title) === chapterKey(prev.title)) {
                // Giu tieu de hoa (dang chuan), bo tieu de chu thuong.
                if (cur.title.indexOf("CHAPTER") === 0) {
                    out[j] = cur;
                }
                drop = true;
                break;
            }
        }
        if (!drop) out.push(cur);
    }
    return out;
}
// bo match nao ma match ke tiep cach no duoi 600 ky tu. Chi dung cho cac
// pattern du phong (chu thuong / Chapter); pattern CHAPTER hoa khong can
// vi muc luc cua Gutenberg thuong viet "Chapter" chu thuong.
function dropClustered(matches) {
    var kept = [];
    var i = 0;
    for (i = 0; i < matches.length; i++) {
        var cur = matches[i];
        var next = matches[i + 1];
        if (next && (next.index - cur.index) < 600) continue;
        if (cur.title.indexOf("...") !== -1) continue;
        kept.push(cur);
    }
    return kept;
}

// Tach ban text thanh cac chuong { title, body }.
//   - Cat bo header ban quyen truoc dong "*** START OF THE PROJECT
//     GUTENBERG EBOOK" va footer giay phep sau dong "*** END OF ...".
//   - Phan mo dau truoc chuong 1 (trang tua, loi tua): cat tai dong
//     "CONTENTS" neu co, giu lai lam chuong "Mở đầu" khi dai hon 300 ky tu.
//   - Thu tieu de CHAPTER hoa truoc, gop them tieu de Chapter chu thuong
//     (mot so sach tron ca hai dang; caption minh hoa trung so chuong thi
//     bo); chi khi khong co tieu de hoa nao moi dung rieng tieu de chu
//     thuong hoac BOOK/PART/VOLUME. Pattern nao cho it nhat 1 chuong
//     (sau khi loc cum muc luc) thi dung.
//   - Bo chuong co body ngan hon 200 ky tu (thuong la dong muc luc lot).
//   - Khong tach duoc chuong nao: tra ve 1 chuong "Toàn bộ sách".
function splitChapters(raw) {
    var text = String(raw || "").replace(/\r\n?/g, "\n");
    var start = text.search(/\*\*\* START OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
    if (start >= 0) {
        var nl = text.indexOf("\n", start);
        text = nl >= 0 ? text.slice(nl + 1) : "";
    }
    var end = text.search(/\*\*\* END OF (THE|THIS) PROJECT GUTENBERG EBOOK/i);
    if (end >= 0) text = text.slice(0, end);

    var patterns = [
        /^CHAPTER\s+(?:[IVXLCDM]+|\d+)\b[^\n]*/gm,
        /^Chapter\s+\d+\b[^\n]*/gm,
        /^Chapter\s+[IVXLCDM]+\b[^\n]*/gm,
        /^(?:BOOK|PART|VOLUME)\s+(?:[IVXLCDM]+|\d+)\b[^\n]*/gm
    ];
    // Tieu de hoa la dang chuan; tieu de chu thuong chi la bo sung (mot so
    // sach tron ca hai dang trong cung mot ban text). Gop ca hai, loai
    // caption minh hoa trung so chuong; chi khi khong co tieu de hoa nao
    // moi dung rieng tieu de chu thuong hoac BOOK/PART/VOLUME.
    var upper = findHeadings(text, patterns[0]);
    var mixed = [];
    var p = 0;
    for (p = 1; p <= 2; p++) {
        mixed = mixed.concat(dropClustered(findHeadings(text, patterns[p])));
    }
    var matches = [];
    if (upper.length > 0) {
        matches = mergeChapters(upper, mixed);
    } else if (mixed.length > 0) {
        matches = mixed;
    } else {
        matches = findHeadings(text, patterns[3]);
    }
    // Chuan hoa tieu de: "Chapter I.]" (caption minh hoa cua Gutenberg)
    // thanh "Chapter I." — bo dau "]" thua o cuoi.
    var k = 0;
    for (k = 0; k < matches.length; k++) {
        matches[k].title = matches[k].title.replace(/\]+\s*$/, "");
    }

    var chapters = [];
    if (matches.length === 0) {
        var whole = text.replace(/^\s+|\s+$/g, "");
        if (whole) chapters.push({ title: "Toàn bộ sách", body: whole });
        return chapters;
    }

    var intro = text.slice(0, matches[0].index);
    // Cat bo bang muc luc nam trong phan mo dau (cac dong dang '"Cau mo
    // dau chuong"  <so trang>' hoac "Heading to Chapter ..."): giu lai
    // trang tua / loi tua, bo danh sach muc luc dai hang chuc KB.
    var contentsAt = intro.search(/^\s*CONTENTS\s*$/im);
    if (contentsAt >= 0) intro = intro.slice(0, contentsAt);
    var listAt = intro.search(/^["\u201c][^"\u201d\n]{3,}["\u201d]\s+\d+\s*$|^Heading to Chapter\b/im);
    if (listAt >= 0) intro = intro.slice(0, listAt);
    intro = intro.replace(/^\s+|\s+$/g, "");
    if (intro.length > 300) {
        chapters.push({ title: "Mở đầu", body: intro });
    }

    var i = 0;
    for (i = 0; i < matches.length; i++) {
        var bodyStart = matches[i].index;
        var bodyEnd = (i + 1 < matches.length) ? matches[i + 1].index : text.length;
        var body = text.slice(bodyStart, bodyEnd);
        // Bo chinh dong tieu de khoi body (tieu de da lam ten chuong).
        var firstNl = body.indexOf("\n");
        body = firstNl >= 0 ? body.slice(firstNl + 1) : "";
        body = body.replace(/^\s+|\s+$/g, "");
        if (body.length < 200 && matches.length > 1) continue;
        chapters.push({ title: matches[i].title, body: body });
    }
    if (chapters.length === 0) {
        var fallback = text.replace(/^\s+|\s+$/g, "");
        if (fallback) chapters.push({ title: "Toàn bộ sách", body: fallback });
    }
    return chapters;
}

// Text tho cua 1 chuong -> HTML cho trinh doc: moi doan (cach nhau bang
// dong trong) thanh <p>, xuong dong don trong doan gop thanh khoang trang.
function chapterHtml(body) {
    var out = [];
    var paras = String(body || "").split(/\n\s*\n/);
    var i = 0;
    for (i = 0; i < paras.length; i++) {
        var p = paras[i].replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        if (!p) continue;
        out.push("<p>" + htmlEscape(p) + "</p>");
    }
    return out.join("\n");
}

// "Austen, Jane, 1775-1817" -> "Jane Austen". Khong doi duoc thi tra chuoi
// goc (bo khoang trang thua), khong bia ten.
function formatAuthor(raw) {
    var s = cleanText(raw);
    if (!s) return "";
    var parts = s.split(",");
    if (parts.length >= 2) {
        var last = cleanText(parts[0]);
        var first = cleanText(parts[1]);
        if (last && first && first.search(/\d/) === -1) {
            return first + " " + last;
        }
    }
    return s;
}

// Doc cac hang cua bang bibrec tren trang chi tiet: tra ve mang
// { label, td } (td la Element, de lay ca text lan link ben trong).
function bibrecRows(doc) {
    var rows = [];
    doc.select("table.bibrec tr").forEach(function (tr) {
        var th = safeFirst(tr.select("th"));
        var td = safeFirst(tr.select("td"));
        if (!th || !td) return;
        rows.push({ label: cleanText(th.text()), td: td });
    });
    return rows;
}

// --- Doc ban HTML "Read online" (duong chinh cua T78) ----------------------
// Ban HTML cua Gutenberg (vd. /cache/epub/1342/pg1342-images.html) dat moi
// chuong trong mot <h2> co neo <a id="CHAPTER_II"> / <a id="chap01"> /
// <a id="letter1"> (kiem chung live 2026-12-06 tren #1342, #11, #84).
// toc.js dung selector CSS "h2" + "a[id]" de lap muc luc; chap.js cat
// chuong tu HTML tho bang vi tri chuoi (runtime KHONG co .parent() nen
// khong leo DOM tu neo len h2 duoc — xem ghi chu o file chap.js).

// Tai ban HTML doc online (co pacing + retry qua pacedFetch, timeout 30s).
// Tra ve { ok: true, text } hoac { ok: false, status, error }.
function fetchHtmlText(url) {
    var r = pacedFetch(url, { timeout: 30000 });
    if (!r || !r.ok || !r.res) {
        var status = r ? r.status : 0;
        var err = (r && r.error) ? r.error : "network error";
        if (status === 404) {
            return { ok: false, status: 404, error: "Không có bản HTML đọc online (HTTP 404): " + url };
        }
        if (status === 429 || status === 405) {
            return { ok: false, status: status, error: rateLimitErrorMessage("gutenberg.org", "www.gutenberg.org", (r && r.cooldownRemainingMs) || 0) };
        }
        return { ok: false, status: status, error: "Không tải được bản HTML (HTTP " + status + ", " + err + "): " + url };
    }
    var text = "";
    try {
        text = r.res.text();
    } catch (e) {
        return { ok: false, status: 0, error: "Không đọc được nội dung bản HTML: " + url };
    }
    if (!text) return { ok: false, status: 0, error: "Bản HTML rỗng: " + url };
    return { ok: true, text: text };
}

// h2 nay co phai tieu de chuong khong? Neo id dang CHAPTER_/chap/letter
// la dau hieu chinh (tieu de h2 cua #1342 con kem caption minh hoa o
// truoc chu "CHAPTER", nen khong doi text phai bat dau bang "Chapter").
function isChapterHeading(text, anchorId) {
    var t = cleanText(String(text || ""));
    if (/^(chapter|letter|part|book|section)\s+[IVXLCDM0-9]/i.test(t)) return true;
    var a = String(anchorId || "");
    if (/^(chap|chapter|letter|part|book|section)/i.test(a)) return true;
    return false;
}

// Chuan hoa tieu de chuong tu text tho cua h2: cat bo caption minh hoa
// dung truoc chu "CHAPTER" (vd. "I hope Mr. Bingley will like it.
// CHAPTER II." -> "Chapter II."), giu phan ten chuong sau so chuong
// (vd. "CHAPTER I. Down the Rabbit-Hole" -> "Chapter I. Down the
// Rabbit-Hole").
function htmlChapterTitle(raw) {
    var t = cleanText(htmlDecode(String(raw || "")));
    var m = t.match(/(chapter|letter|part|book|section)\b[\s\S]*/i);
    if (m) t = cleanText(m[0]);
    t = t.replace(/^CHAPTER\b/i, "Chapter");
    t = t.replace(/^LETTER\b/i, "Letter");
    t = t.replace(/^PART\b/i, "Part");
    t = t.replace(/^BOOK\b/i, "Book");
    t = t.replace(/^SECTION\b/i, "Section");
    return t;
}

// Lap muc luc tu Document cua ban HTML: moi h2 chuong thanh mot muc
// { name, url, description, lock, pay }, url dang <html-url>#<neo>.
// h2 khong co neo thi dung fragment tong hop "#h2idx-<chi so h2>" de
// chap.js tim lai dung h2 do theo thu tu.
function parseHtmlToc(doc, htmlUrl) {
    var out = [];
    var seen = {};
    var idx = 0;
    doc.select("h2").forEach(function (h2) {
        var myIdx = idx;
        idx++;
        var anchor = safeFirst(h2.select("a[id]"));
        var anchorId = anchor ? anchor.attr("id") : "";
        var text = cleanText(h2.text());
        if (!isChapterHeading(text, anchorId)) return;
        var frag = anchorId || ("h2idx-" + myIdx);
        var link = htmlUrl + "#" + frag;
        if (seen[link]) return;
        seen[link] = true;
        var name = htmlChapterTitle(text);
        if (!name) name = "Chương " + (out.length + 1);
        out.push({ name: name, url: link, description: "", lock: false, pay: false });
    });
    return out;
}

// Tim vi tri mo the <h2 (khong phan biet hoa/thuong) tu vi tri from.
function findH2(raw, from) {
    var a = raw.indexOf("<h2", from);
    var b = raw.indexOf("<H2", from);
    if (a === -1) return b;
    if (b === -1) return a;
    return a < b ? a : b;
}

// Cat 1 chuong tu HTML tho theo fragment cua toc.js:
//   "#CHAPTER_II" / "#chap01" / "#letter1" — tim id="..." roi lay h2
//     chua no lam tieu de; noi dung tu sau </h2> den <h2> ke tiep.
//   "#h2idx-N" — lay h2 thu N (tinh tu 0) trong toan bo file.
// Tra ve { ok: true, title, html } hoac { ok: false, error }.
function extractHtmlChapter(raw, frag) {
    var text = String(raw || "");
    frag = String(frag || "");
    var h2Start = -1;
    var h2EndTag = -1;
    if (frag.indexOf("h2idx-") === 0) {
        var want = parseInt(frag.slice(6), 10);
        if (isNaN(want) || want < 0) return { ok: false, error: "Fragment chương không hợp lệ: #" + frag };
        var pos = 0;
        var n = -1;
        var found = -1;
        while (n < want) {
            found = findH2(text, pos);
            if (found === -1) break;
            n++;
            pos = found + 3;
        }
        if (found === -1 || n !== want) return { ok: false, error: "Không tìm thấy tiêu đề chương #" + frag };
        h2Start = found;
        h2EndTag = text.indexOf("</h2>", h2Start);
        if (h2EndTag === -1) h2EndTag = text.indexOf("</H2>", h2Start);
    } else {
        var anchorPos = text.indexOf('id="' + frag + '"');
        if (anchorPos === -1) anchorPos = text.indexOf("id='" + frag + "'");
        if (anchorPos === -1) return { ok: false, error: "Không tìm thấy neo chương #" + frag + " trong bản HTML" };
        h2Start = text.lastIndexOf("<h2", anchorPos);
        if (h2Start === -1) h2Start = text.lastIndexOf("<H2", anchorPos);
        if (h2Start === -1) h2Start = anchorPos;
        h2EndTag = text.indexOf("</h2>", anchorPos);
        if (h2EndTag === -1) h2EndTag = text.indexOf("</H2>", anchorPos);
    }
    if (h2EndTag === -1) return { ok: false, error: "Bản HTML thiếu thẻ đóng </h2> ở chương #" + frag };

    var h2Inner = text.slice(h2Start, h2EndTag);
    var gt = h2Inner.indexOf(">");
    var title = htmlChapterTitle(gt >= 0 ? h2Inner.slice(gt + 1) : h2Inner);
    if (!title) title = "Chương";

    var contentStart = h2EndTag + 5;
    var contentEnd = text.length;
    var nextH2 = findH2(text, contentStart);
    if (nextH2 !== -1 && nextH2 < contentEnd) contentEnd = nextH2;
    var footerMarks = ['id="pg-footer-heading"', "*** END OF THE PROJECT GUTENBERG EBOOK", "*** END OF THIS PROJECT GUTENBERG EBOOK"];
    var f = 0;
    for (f = 0; f < footerMarks.length; f++) {
        var fp = text.indexOf(footerMarks[f], contentStart);
        if (fp !== -1 && fp < contentEnd) contentEnd = fp;
    }
    var slice = text.slice(contentStart, contentEnd);
    // Bo khoi script/style trong lat cat (khong phai noi dung truyen).
    slice = slice.replace(/<script[\s\S]*?<\/script>/gi, " ");
    slice = slice.replace(/<style[\s\S]*?<\/style>/gi, " ");

    var paras = [];
    var re = /<p(\s[^>]*)?>([\s\S]*?)<\/p>/gi;
    var m = null;
    while ((m = re.exec(slice)) !== null) {
        var p = cleanText(htmlDecode(m[2].replace(/<[^>]+>/g, " ")));
        if (!p) continue;
        if (/^\{\d+\}$/.test(p)) continue;
        if (p === "[Image unavailable.]") continue;
        paras.push(p);
    }
    // Du phong: chuong khong dung <p> (tho / kich ban dung <div>...):
    // boc text tho, tach doan theo dong trong (tach TRUOC khi gop
    // khoang trang — cleanText se xoa het xuong dong).
    if (paras.length < 2) {
        var plain = htmlDecode(slice.replace(/<[^>]+>/g, "\n"));
        var chunks = plain.split(/\n\s*\n/);
        var c = 0;
        paras = [];
        for (c = 0; c < chunks.length; c++) {
            var q = cleanText(chunks[c]);
            if (!q) continue;
            if (/^\{\d+\}$/.test(q)) continue;
            if (q === "[Image unavailable.]") continue;
            paras.push(q);
        }
    }
    if (paras.length === 0) return { ok: false, error: "Chương trống: " + title };
    var html = "";
    var i = 0;
    for (i = 0; i < paras.length; i++) {
        html += "<p>" + htmlEscape(paras[i]) + "</p>\n";
    }
    return { ok: true, title: title, html: html };
}
