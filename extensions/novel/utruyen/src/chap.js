// chap.js — Noi dung chuong: /truyen/<slug>/chuong/chuong-<n>.
// Noi dung day du trong div.content-display (kiem chung tu VM
// 2026-11-22: chuong 1 truyen mau ~10.212 ky tu text, cac doan <p>
// sach, khong can dang nhap, khong preview, khong khoa). Tieu de
// chuong o h1 ("Chuong N").
// Neu khong tim thay noi dung thi kiem tra dau hieu dang nhap/khoa
// chuong trong HTML tho truoc khi bao loi — chuong VIP (neu co) bao
// loi tieng Viet ro rang, khong mo khoa.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var r = fetchUPage(url);
    if (r.error) return Response.error(r.error);

    var doc = r.doc;
    var contentEl = safeFirst(doc.select("div.content-display"));

    if (contentEl) {
        contentEl.select("script, style, ins, noscript, iframe, button").remove();
        var html = contentEl.html();
        if (html && html.trim().length > 0) {
            html = html.replace(/<p[^>]*>\s*(<br[^>]*>)?\s*<\/p>/gi, "");
            var title = "";
            var titleEl = safeFirst(doc.select("h1"));
            if (titleEl) title = cleanText(titleEl.text());
            if (!title) {
                var titleTag = safeFirst(doc.select("title"));
                if (titleTag) {
                    title = cleanText(titleTag.text()).replace(/\s*\|\s*uTruyện\s*$/i, "").trim();
                }
            }
            return Response.success(cleanHtml(html), title);
        }
    }

    var raw = String(r.rawHtml || "").toLowerCase();
    if (raw.indexOf("chương vip") !== -1 || raw.indexOf("chuong vip") !== -1) {
        return Response.error("Chương này là chương VIP — cần mua trên utruyen.com, extension không mở khóa chương trả phí.");
    }
    if (raw.indexOf("đăng nhập") !== -1 && raw.indexOf("để đọc") !== -1) {
        return Response.error("Chương này yêu cầu đăng nhập — hãy đăng nhập trên utruyen.com rồi thử lại.");
    }
    if (raw.indexOf("cần mua") !== -1 || raw.indexOf("mua chương") !== -1) {
        return Response.error("Chương này yêu cầu mua — extension không mở khóa chương trả phí.");
    }
    return Response.error("Không tìm thấy nội dung chương — có thể chương này yêu cầu đăng nhập hoặc đã bị khóa.");
}
