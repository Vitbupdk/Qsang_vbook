// /data/user/0/com.agy/files/workspace/3/extensions/video/facebook/src/search.js
// Phuc vu cac tab Home, The loai (genre.js), Bo suu tap da luu, Livestream, Kenh/Page, dan link & tim kiem (Rhino ES5).
load('config.js');
load('helper.js');

function execute(key, page) {
    var q = cleanText(key || "");
    var cursor = cleanText(page || "");

    // 1. Watch / De xuat (ca nhan hoa, phan trang vo han).
    if (!q || q === "watch_feed") {
        var wRes = fetchWatchFeedPage(cursor);
        if (wRes.error && (!wRes.items || wRes.items.length === 0)) {
            return Response.error(wRes.error);
        }
        return Response.success(wRes.items || [], wRes.nextCursor || "");
    }

    // 2. Video da luu (phan trang vo han).
    if (q === "saved_videos") {
        var sRes = fetchSavedVideosPage(cursor, "");
        if (sRes.error && (!sRes.items || sRes.items.length === 0)) {
            return Response.error(sRes.error);
        }
        if (!sRes.items || sRes.items.length === 0) {
            return Response.error("Không tìm thấy video nào trong mục Đã lưu của Facebook.");
        }
        return Response.success(sRes.items, sRes.nextCursor || "");
    }

    // 3. Bo suu tap Da luu cu the (saved_col:<collectionId>).
    if (q.indexOf("saved_col:") === 0) {
        var colId = q.substring(10).trim();
        var colRes = fetchSavedVideosPage(cursor, colId);
        if (colRes.error && (!colRes.items || colRes.items.length === 0)) {
            return Response.error(colRes.error);
        }
        if (!colRes.items || colRes.items.length === 0) {
            return Response.error("Bộ sưu tập này hiện chưa có video (hoặc chỉ chứa bài viết/ảnh).");
        }
        return Response.success(colRes.items, colRes.nextCursor || "");
    }

    // 4. Livestream dang phat.
    if (q === "live_feed") {
        var lRes = fetchLiveFeedPage(cursor);
        if (lRes.error && (!lRes.items || lRes.items.length === 0)) {
            return Response.error(lRes.error);
        }
        return Response.success(lRes.items || [], lRes.nextCursor || "");
    }

    // 5. Bang tin Video (News Feed + noi tiep Watch feed vo han).
    if (q === "home_feed") {
        var hRes = fetchHomeFeedPage(cursor);
        if (hRes.error && (!hRes.items || hRes.items.length === 0)) {
            return Response.error(hRes.error);
        }
        if (!hRes.items || hRes.items.length === 0) {
            return Response.error("Bảng tin hiện chưa có video mới. Thử tab Watch hoặc Video đã lưu.");
        }
        return Response.success(hRes.items, hRes.nextCursor || "");
    }

    // 6. Kenh / Page (tu dong rut Kenh tu kho Video da luu + SAVED_PAGES).
    if (q === "saved_pages" || q === "guide") {
        var pItems = fetchSavedAndFollowedPages();
        if (pItems.length === 0) {
            return Response.error("Chưa có Page nào. Hãy đăng nhập Facebook hoặc thêm Page trong Cài đặt > SAVED_PAGES.");
        }
        return Response.success(pItems, "");
    }

    // 7. Chu de / The loai (topic:<key>, xoay truy van 3 trang).
    if (q.indexOf("topic:") === 0) {
        var tKey = q.substring(6).trim();
        var tRes = fetchTopicVideosPage(tKey, cursor);
        if (tRes.error && (!tRes.items || tRes.items.length === 0)) {
            return Response.error(tRes.error);
        }
        return Response.success(tRes.items || [], tRes.nextCursor || "");
    }

    // 8. Da xem gan day (localStorage).
    if (q === "recent_history") {
        var hist = getRecentHistory();
        if (hist.length === 0) {
            return Response.error("Chưa có lịch sử xem cục bộ. Mở thử 1 video từ Watch hoặc Video đã lưu.");
        }
        return Response.success(hist, "");
    }

    // 9. Dan URL Facebook truc tiep vao o tim kiem.
    if (/^(https?:\/\/)?(((www|m|mbasic|web|mobile|touch)\.)?facebook\.com\/|fb\.watch\/)/i.test(q)) {
        var url = normalizeFbUrl(q);
        var vid = extractFbVideoId(url);
        var slug = extractFbPageSlug(url);
        var title = vid ? ("Facebook Video #" + vid) : (slug ? ("Page: " + slug) : "Mở liên kết Facebook");
        return Response.success([{
            name: title,
            link: url,
            cover: "",
            description: "Bấm để mở chi tiết và phát video"
        }], "");
    }

    // 10. Tim kiem tu khoa.
    var kwRes = searchFacebookVideos(q);
    if (kwRes.error && (!kwRes.items || kwRes.items.length === 0)) {
        return Response.error(kwRes.error);
    }
    if (!kwRes.items || kwRes.items.length === 0) {
        return Response.error("Không tìm thấy video cho từ khóa: " + q);
    }
    return Response.success(kwRes.items, "");
}
