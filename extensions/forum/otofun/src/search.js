// search.js — tim kiem thread tren Otofun (XenForo).
//
// Tham khao co che tu Darkrai9x/vbook-extensions (otofun/src/search.js):
// XenForo chi tim kiem qua POST kem _xfToken. Token duoc doc truc tiep tu
// thuoc tinh data-csrf cua the <html> (khong can doc cookie xf_csrf thu cong;
// cookie jar cua app tu gui kem session cookie khi POST).
// Body bat buoc la chuoi application/x-www-form-urlencoded (dang object bi
// chan boi kiem tra bao mat cua XenForo).
// Trang tiep theo nhan path bat dau bang "/" hoac URL day du tu data2.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');

function execute(query, page) {
    query = query || "";
    page = page || "";

    if (page && (page.indexOf("/") === 0 || page.indexOf("http") === 0)) {
        var nextUrl = page.indexOf("http") === 0 ? page : BASE_URL + page;
        var nextRes = fetch(nextUrl);
        if (!nextRes.ok) {
            return Response.error("Không tải được trang kết quả tìm kiếm (HTTP " + nextRes.status + ")");
        }
        return parseSearchResults(nextRes.html());
    }

    var kw = String(query).replace(/^\s+|\s+$/g, "");
    if (!kw) {
        return Response.success([], "");
    }

    var formRes = fetch(BASE_URL + "/search/");
    if (!formRes.ok) {
        return Response.error("Không mở được trang tìm kiếm (HTTP " + formRes.status + ")");
    }

    var formDoc = formRes.html();
    var token = formDoc.select("html").attr("data-csrf");
    if (!token) {
        token = formDoc.select("input[name=\"_xfToken\"]").attr("value");
    }
    if (!token) {
        return Response.error("Không lấy được mã CSRF (_xfToken) từ trang tìm kiếm Otofun.");
    }

    var resultRes = fetch(BASE_URL + "/search/search", {
        method: "POST",
        headers: {
            "Referer": BASE_URL + "/search/",
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "keywords=" + encodeURIComponent(kw) + "&t=thread&_xfToken=" + encodeURIComponent(token)
    });
    if (!resultRes.ok) {
        return Response.error("Tìm kiếm thất bại (HTTP " + resultRes.status + ")");
    }
    return parseSearchResults(resultRes.html());
}

function escapeHtmlText(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function assetUrlSearch(src) {
    if (!src) return "";
    if (src.indexOf("//") === 0) return "https:" + src;
    return src.indexOf("http") === 0 ? src : toAbs(src);
}

function parseSearchResults(doc) {
    // Bo icon SVG huy hieu tich xanh de tranh lot <title> vao ten tac gia.
    doc.select(".username svg, .message-name svg").remove();

    var items = [];
    doc.select("li.block-row .contentRow").forEach(function (el) {
        var titleLink = el.select(".contentRow-title a[href*=\"/threads/\"]").first();
        if (!titleLink || !titleLink.attr("href")) return;

        var replies = "";
        el.select(".contentRow-minor li").forEach(function (li) {
            var m = String(li.text() || "").match(/^Trả lời:\s*(.+)$/);
            if (m) replies = m[1];
        });

        var authorEl = el.select(".contentRow-minor .username").first();
        var avatarEl = el.select(".contentRow-figure img").first();
        var boardEl = el.select(".contentRow-minor a[href*=\"/forums/\"]").first();
        var timeEl = el.select(".contentRow-minor time").first();
        var timeText = "";
        if (timeEl && (timeEl.attr("title") || timeEl.text())) {
            timeText = timeEl.attr("title") || timeEl.attr("data-time") || timeEl.text();
        }

        items.push({
            name: escapeHtmlText(String(titleLink.text() || "").replace(/\u00a0/g, " ").replace(/^\s+|\s+$/g, "")),
            link: toAbs(titleLink.attr("href")),
            description: el.select(".contentRow-snippet").text(),
            author: authorEl ? authorEl.text() : "",
            avatar: avatarEl ? assetUrlSearch(avatarEl.attr("src")) : "",
            time: timeText,
            replies: replies,
            board: boardEl ? boardEl.text() : ""
        });
    });

    var nextHref = doc.select("a.pageNav-jump--next").attr("href") || "";
    return Response.success(items, nextHref);
}
