// detail.js — thong tin chi tiet mot sach tren Project Gutenberg.
//
// Selector that theo khao sat live 2026-12-05 (trang /ebooks/1342):
//   h1 "Ten sach by Tac gia"; img.cover-art anh bia;
//   table.bibrec: hang Author ("Austen, Jane, 1775-1817"), Language,
//     LoC Class, Subject (a.block -> /ebooks/subject/<so>), Category,
//     Release Date, Downloads ("234413 downloads in the last 30 days").
// Ten sach cat bo duoi " by <tac gia hien thi>"; tac gia doi "Ho, Ten,
// nam sinh-nam mat" thanh "Ten Ho". Chu de tro ve list.js.
//
// Nap file: config.js, config-helpers.js, fetch-helpers.js,
// rate-limit.js, safe-first.js, helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var id = gutenbergId(url);
    if (!id) return Response.error("Không đọc được mã sách Gutenberg từ URL: " + url);

    rateLimitDelay("www.gutenberg.org");
    var doc = fetchDoc(url);
    if (!doc) return Response.error("Không tải được trang sách: " + url);

    var h1 = safeFirst(doc.select("h1"));
    var fullTitle = h1 ? cleanText(h1.text()) : "";
    if (!fullTitle) return Response.error("Không đọc được tên sách: " + url);

    var rows = bibrecRows(doc);
    var author = "";
    var language = "";
    var locClass = "";
    var category = "";
    var releaseDate = "";
    var downloads = "";
    var subjects = [];
    var i = 0;
    for (i = 0; i < rows.length; i++) {
        var label = rows[i].label;
        var td = rows[i].td;
        if (label === "Author" && !author) {
            var authorLink = safeFirst(td.select("a"));
            author = formatAuthor(authorLink ? authorLink.text() : td.text());
        } else if (label === "Language" && !language) {
            language = cleanText(td.text());
        } else if (label === "LoC Class" && !locClass) {
            locClass = cleanText(td.text());
        } else if (label === "Category" && !category) {
            category = cleanText(td.text());
        } else if (label === "Release Date" && !releaseDate) {
            releaseDate = cleanText(td.text());
        } else if (label === "Downloads" && !downloads) {
            downloads = cleanText(td.text());
        } else if (label === "Subject") {
            var subLink = safeFirst(td.select("a"));
            var subTitle = subLink ? cleanText(subLink.text()) : cleanText(td.text());
            if (subTitle && subjects.length < 8) {
                subjects.push({
                    title: htmlDecode(subTitle),
                    input: subLink ? absUrl(subLink.attr("href")) : "",
                    script: "list.js"
                });
            }
        }
    }
    // Chi giu chu de co link that (mo duoc danh sach); bo muc khong link.
    var genres = [];
    for (i = 0; i < subjects.length; i++) {
        if (subjects[i].input) genres.push(subjects[i]);
    }

    // Ten sach: bo duoi " by <tac gia>" o cuoi h1 (vd. "Pride and Prejudice
    // by Jane Austen" -> "Pride and Prejudice").
    var name = fullTitle;
    if (author) {
        var suffix = " by " + author;
        if (name.slice(name.length - suffix.length) === suffix) {
            name = name.slice(0, name.length - suffix.length);
        }
    }
    if (!name) name = fullTitle;

    var cover = "";
    var img = safeFirst(doc.select("img.cover-art"));
    if (img) cover = absUrl(img.attr("src"));

    var description = "Sách công cộng (public domain) từ Project Gutenberg, đọc miễn phí toàn văn.";
    if (language) description += " Ngôn ngữ: " + language + ".";
    if (subjects.length > 0) {
        var subNames = [];
        for (i = 0; i < subjects.length; i++) subNames.push(subjects[i].title);
        description += " Chủ đề: " + subNames.join("; ") + ".";
    }

    var detailHtml = "";
    if (author) detailHtml += "Tác giả: " + author + "<br>";
    if (language) detailHtml += "Ngôn ngữ: " + language + "<br>";
    if (locClass) detailHtml += "Phân loại: " + locClass + "<br>";
    if (category) detailHtml += "Dạng sách: " + category + "<br>";
    if (releaseDate) detailHtml += "Phát hành: " + releaseDate + "<br>";
    if (downloads) detailHtml += "Lượt tải: " + downloads + "<br>";
    detailHtml += "Mã sách Gutenberg: " + id;

    return Response.success({
        name: htmlDecode(name),
        author: author,
        cover: cover,
        description: description,
        detail: detailHtml,
        url: url,
        type: "novel",
        format: "novel",
        ongoing: false,
        genres: genres
    });
}
