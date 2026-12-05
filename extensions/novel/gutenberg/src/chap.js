// chap.js - doc noi dung tung chuong tu ban HTML Project Gutenberg.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    var idx = pgGetChapIndex(url);
    var cleanUrl = normalizeUrl(pgStripHash(url));
    var id = pgExtractId(cleanUrl);
    if (!id) return Response.error("Không xác định được mã sách Gutenberg từ URL chương: " + url);

    var loaded = pgLoadBookHtml(id);
    if (!loaded.ok) {
        return Response.error(pgErr("Không tải được nội dung chương", loaded, cleanUrl));
    }

    var chap = pgExtractChapters(loaded.text, loaded.isText, id, idx);
    if (!chap || !chap.html) {
        return Response.error("Không tìm thấy chương #" + (idx + 1) + " trong sách #" + id + ".");
    }

    var out = "";
    try { out = cleanHtml(chap.html); } catch (e) { out = chap.html; }
    if (!out || pgTrim(out.replace(/<[^>]+>/g, "")).length < 20) {
        out = chap.html;
    }
    return Response.success(out, chap.name);
}
