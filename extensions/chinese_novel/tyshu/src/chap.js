// chap.js — Noi dung chuong: /<the-loai>/<id>/<cid>.html.
// Noi dung day du trong article.article-post (kiem chung tu VM
// 2026-11-23: chuong 1 truyen mau ~3.694 ky tu text, cac doan <p>
// sach, 0 ky tu PUA, khong can dang nhap, khong preview, khong khoa).
// Tieu de chuong o h1.secondfont.
// Neu khong tim thay noi dung thi kiem tra dau hieu dang nhap/khoa
// chuong trong HTML tho truoc khi bao loi — chuong VIP (neu co) bao
// loi tieng Viet ro rang, khong mo khoa. Neu text dinh nhieu ky tu
// PUA (font ma hoa) thi bao loi thay vi tra text rac (bai hoc task 107).
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('cleanHtml.js');
load('helper.js');

function execute(url) {
    url = normalizeUrl(url);
    var r = fetchTyDoc(url);
    if (r.error) return Response.error(r.error);

    var doc = r.doc;
    var contentEl = safeFirst(doc.select("article.article-post"));

    if (contentEl) {
        contentEl.select("script, style, ins, noscript, iframe, button").remove();
        var html = contentEl.html();
        if (html && html.trim().length > 0) {
            var textOnly = cleanText(contentEl.text());
            if (textOnly.length > 0) {
                var pua = 0;
                for (var i = 0; i < textOnly.length; i++) {
                    var code = textOnly.charCodeAt(i);
                    if (code >= 0xE000 && code <= 0xF8FF) pua++;
                }
                if (pua / textOnly.length > 0.3) {
                    return Response.error("Chương này dùng font mã hoá — extension không đọc được nội dung thật.");
                }
            }
            html = html.replace(/<p[^>]*>\s*(<br[^>]*>)?\s*<\/p>/gi, "");
            var title = "";
            var titleEl = safeFirst(doc.select("h1.secondfont"));
            if (titleEl) title = cleanText(titleEl.text());
            if (!title) {
                var h1El = safeFirst(doc.select("h1"));
                if (h1El) title = cleanText(h1El.text());
            }
            return Response.success(cleanHtml(html), title);
        }
    }

    var raw = String(r.rawHtml || "");
    if (raw.indexOf("VIP") !== -1 || raw.indexOf("付费") !== -1 ||
        raw.indexOf("订阅") !== -1 || raw.indexOf("购买") !== -1) {
        return Response.error("Chương này là chương trả phí — extension không mở khóa chương trả phí.");
    }
    if (raw.indexOf("登录") !== -1) {
        return Response.error("Chương này yêu cầu đăng nhập — hãy đăng nhập trên tyshu.cc rồi thử lại.");
    }
    return Response.error("Không tìm thấy nội dung chương — có thể chương này yêu cầu đăng nhập hoặc đã bị khóa.");
}
