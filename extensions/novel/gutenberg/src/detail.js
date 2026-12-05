// detail.js - thong tin chi tiet mot cuon sach Project Gutenberg.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('helper.js');

function execute(url) {
    var id = pgExtractId(url);
    var target = id ? (BASE_URL + "/ebooks/" + id) : normalizeUrl(pgStripHash(url));
    var r = pgFetchText(target);
    if (!r.ok) return Response.error(pgErr("Không tải được trang sách", r, target));

    var doc = Html.parse(r.text);
    var title = "";
    var author = "";
    var summary = "";
    var notes = [];
    var infoLines = [];
    var genres = [];
    var seenGenre = {};

    pgEach(doc.select("table.bibrec tr"), function (tr) {
        var th = tr.select("th").first();
        var td = tr.select("td").first();
        if (!th || !td) return;
        var label = pgTrim(th.text());
        var key = label.toLowerCase();
        var val = pgTrim(td.text());
        if (!val) return;
        if (key === "title" && !title) {
            title = val;
        } else if ((key === "author" || key === "creator") && !author) {
            author = val.replace(/,\s*\d{3,4}[?]?-\d{0,4}[?]?$/, "");
        } else if (key === "summary" && !summary) {
            pgRemoveAll(td, "button, input, label, script");
            summary = pgTrim(td.text()).replace(/\s*(Read more|Show less)\s*$/i, "");
        } else if (key === "subject" || key === "bookshelf" || key === "category") {
            pgEach(td.select("a[href]"), function (a) {
                var href = String(a.attr("href") || "");
                var gt = pgTrim(a.text());
                if (!href || !gt || href.indexOf("/ebooks/") !== 0 || seenGenre[href]) return;
                seenGenre[href] = true;
                genres.push({ title: gt, input: absUrl(href), script: "book.js" });
            });
            if (key === "category") infoLines.push(label + ": " + val);
        } else if (key === "language" || key === "release date" || key === "downloads" || key === "copyright status" || key === "ebook-no.") {
            infoLines.push(label + ": " + val);
        } else if (key === "note" && notes.length < 2) {
            notes.push(val);
        }
    });

    if (!title) {
        var h1 = doc.select("h1[itemprop=\"name\"], #book_title, h1").first();
        title = pgTrim(h1 ? h1.text() : doc.select("meta[property=\"og:title\"]").attr("content"));
    }
    if (title && author && title.toLowerCase().indexOf(" by " + author.toLowerCase()) !== -1) {
        title = pgTrim(title.substring(0, title.toLowerCase().indexOf(" by " + author.toLowerCase())));
    } else if (title && !author) {
        var bm = title.match(/^(.+?)\s+by\s+(.+)$/);
        if (bm) {
            title = pgTrim(bm[1]);
            author = pgTrim(bm[2]);
        }
    }
    if (!title) return Response.error("Không đọc được tiêu đề sách: " + target);

    var coverEl = doc.select("img.cover-art").first();
    var cover = coverEl ? absUrl(String(coverEl.attr("src") || "")) : String(doc.select("meta[property=\"og:image\"]").attr("content") || "");
    var desc = summary || notes.join("<br>") || String(doc.select("meta[property=\"og:description\"]").attr("content") || "") || String(doc.select("meta[name=\"description\"]").attr("content") || "");

    return Response.success({
        name: title,
        author: author || "Unknown",
        cover: cover || "",
        description: desc || "",
        detail: infoLines.join("<br>"),
        url: target,
        type: "novel",
        format: "novel",
        ongoing: false,
        genres: genres
    });
}
