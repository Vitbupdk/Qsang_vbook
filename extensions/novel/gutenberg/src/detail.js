// detail.js - chi tiet sach Project Gutenberg (/ebooks/<id>).
load('config.js');
load('rate-limit.js');
load('helper.js');

function pushUnique(arr, seen, val) {
    var v = cleanText(val);
    if (v && !seen[v]) {
        seen[v] = true;
        arr.push(v);
    }
}

function execute(url) {
    var norm = normalizeUrl(url);
    var id = extractBookId(norm);
    if (!id) return Response.error("URL sách Project Gutenberg không hợp lệ: " + url);

    var canonUrl = stripSlash(BASE_URL) + "/ebooks/" + id;
    var res = fetchPaced(canonUrl, false);
    if (!res.ok) return Response.error(res.error);
    var doc = res.doc;

    var title = "";
    var authors = [];
    var aSeen = {};
    var contributors = [];
    var cSeen = {};
    var summary = "";
    var noteText = "";
    var language = "";
    var category = "";
    var releaseDate = "";
    var downloads = "";
    var copyright = "";
    var genres = [];
    var gSeen = {};

    var rows = doc.select("table.bibrec tr");
    for (var i = 0; i < rows.size(); i++) {
        var tr = rows.get(i);
        var th = tr.select("th").first();
        var td = tr.select("td").first();
        if (!th || !td) continue;
        var label = cleanText(th.text()).toLowerCase();
        if (label === "title" && !title) {
            title = cleanText(td.text());
        } else if (label === "author" || label === "creator") {
            var aEl = td.select("a").first();
            pushUnique(authors, aSeen, aEl ? aEl.text() : td.text());
        } else if (label === "editor" || label === "translator" || label === "illustrator") {
            var cEl = td.select("a").first();
            pushUnique(contributors, cSeen, cEl ? cEl.text() : td.text());
        } else if (label === "summary" && !summary) {
            td.select("input, label, button, .toggle-btn, script, style").remove();
            summary = cleanText(td.text());
        } else if ((label === "note" || label === "credits") && !noteText) {
            noteText = cleanText(td.text());
        } else if (label === "language" && !language) {
            language = cleanText(td.text());
        } else if (label === "category" && !category) {
            category = cleanText(td.text());
        } else if (label === "release date" && !releaseDate) {
            releaseDate = cleanText(td.text());
        } else if (label === "downloads" && !downloads) {
            downloads = cleanText(td.text());
        } else if (label === "copyright status" && !copyright) {
            copyright = cleanText(td.text());
        } else if ((label === "subject" || label === "bookshelf") && genres.length < 10) {
            var ga = td.select("a").first();
            var gt = cleanText(ga ? ga.text() : td.text());
            if (gt && !gSeen[gt]) {
                gSeen[gt] = true;
                var gh = ga ? String(ga.attr("href") || "") : "";
                var gInput = /^\/ebooks\/(subject|bookshelf|search)\//i.test(gh) ? gh : ("/ebooks/search/?query=" + encodeURIComponent(gt) + "&sort_order=downloads");
                genres.push({ title: gt, input: gInput, script: "book.js" });
            }
        }
    }

    var author = authors.length > 0 ? authors.join("; ") : contributors.join("; ");
    if (!title) {
        var h1 = doc.select("h1[itemprop='name']").first() || doc.select("h1").first();
        var ogT = doc.select("meta[property='og:title']").first() || doc.select("meta[name='title']").first();
        title = cleanText(h1 ? h1.text() : (ogT ? ogT.attr("content") : ""));
        var byIdx = title.lastIndexOf(" by ");
        if (byIdx > 0 && !author) {
            author = cleanText(title.substring(byIdx + 4));
            title = cleanText(title.substring(0, byIdx));
        }
    }
    if (!title) return Response.error("Không đọc được tên sách: " + canonUrl);

    var coverImg = doc.select("img.cover-art").first();
    var ogImg = doc.select("meta[property='og:image']").first();
    var cover = coverImg ? bookCoverUrl(coverImg.attr("src")) : (ogImg ? bookCoverUrl(ogImg.attr("content")) : "");

    var ogDesc = doc.select("meta[property='og:description']").first();
    var description = summary || noteText || (ogDesc ? cleanText(ogDesc.attr("content")) : "");

    var info = [];
    if (author) info.push("Tác giả: " + author);
    if (language) info.push("Ngôn ngữ: " + language);
    if (category) info.push("Loại: " + category);
    if (releaseDate) info.push("Phát hành: " + releaseDate);
    if (downloads) info.push("Lượt tải: " + downloads);
    if (copyright) info.push("Bản quyền: " + copyright);
    info.push("Mã sách: #" + id);

    return Response.success({
        name: title,
        author: author,
        cover: cover,
        description: description,
        detail: info.join("<br>"),
        url: canonUrl,
        type: "novel",
        format: "novel",
        ongoing: false,
        genres: genres
    });
}
