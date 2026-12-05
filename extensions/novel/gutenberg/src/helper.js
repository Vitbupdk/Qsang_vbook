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
        "&nbsp;": " "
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
