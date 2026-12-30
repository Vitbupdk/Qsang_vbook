// chap.js — noi dung mot chuong alicesw (/read/<chapter_no>).
// Goi /api/v1/chapters/<chapter_no> de lay JSON noi dung sach + tieu de.
// Neu chua dang nhap va vuot qua 3 chuong mien phi cho khach, API tra 401.
load('config.js');
load('rate-limit.js');
load('safe-first.js');

function extractChapterNo(url) {
    var m = safeString(url).match(/\/read\/(\d+)/);
    return m ? m[1] : "";
}

function readFromHtml(doc) {
    if (!doc) return null;
    var contentEl = safeFirst(doc.select("[class*='ChapterContent_content']"));
    if (!contentEl) return null;
    var html = safeString(contentEl.html());
    if (!html) return null;
    var titleEl = safeFirst(doc.select("header h2"));
    if (!titleEl) titleEl = safeFirst(doc.select("h2"));
    var title = titleEl ? cleanText(titleEl.text()) : "";
    return { html: html, title: title };
}

function execute(url) {
    url = buildAbsoluteUrl(toWww(url));
    if (!url) return Response.error("Đường dẫn chương không hợp lệ");
    var chapterNo = extractChapterNo(url);

    if (!chapterNo) {
        var legacyRes = fetchPage(url);
        if (!legacyRes.ok) return Response.error("Không tải được chương (HTTP " + legacyRes.status + ")");
        var legacyDoc = legacyRes.html();
        var canonicalEl = safeFirst(legacyDoc.select("link[rel='canonical']"));
        if (canonicalEl) {
            chapterNo = extractChapterNo(canonicalEl.attr("href"));
        }
        if (!chapterNo) {
            var direct = readFromHtml(legacyDoc);
            if (direct) return Response.success(direct.html, direct.title);
            return Response.error("Không xác định được mã chương từ liên kết cũ");
        }
    }

    var apiRes = fetchPage(BASE_URL + "/api/v1/chapters/" + chapterNo);
    if (apiRes.status === 401) {
        return Response.error("Chương này yêu cầu đăng nhập trên alicesw.com (khách chỉ đọc miễn phí 3 chương đầu).");
    }
    if (!apiRes.ok) {
        return Response.error("Không tải được chương (HTTP " + apiRes.status + ")");
    }
    var json = parseJsonResponse(apiRes);
    if (!json || !json.data) {
        return Response.error("Không đọc được dữ liệu chương");
    }
    if (json.data.can_read === false && !json.data.content) {
        return Response.error("Chương này bị khóa hoặc yêu cầu đăng nhập trên alicesw.com.");
    }
    var rawContent = safeString(json.data.content);
    if (!rawContent) {
        var pageRes = fetchPage(BASE_URL + "/read/" + chapterNo);
        if (pageRes.ok) {
            var fromPage = readFromHtml(pageRes.html());
            if (fromPage) return Response.success(fromPage.html, fromPage.title);
        }
        return Response.error("Không đọc được nội dung chương");
    }

    var title = "";
    if (json.data.chapter) {
        title = cleanText(json.data.chapter.display_title || json.data.chapter.title);
    }
    return Response.success(textToHtml(rawContent), title);
}
