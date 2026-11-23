// search.js — Tim kiem theo tu khoa (execute(key, page) -> items, nextPage).
//
// Form tim kiem cua site: POST /e/search/index.php, field keyboard +
// show=title + tempid=1 (kieu EmpireCMS, kiem chung tu HTML trang chu
// 2026-11-23: form#schform). Duong /e/search/ bi Cloudflare chan tu VM
// (GET tra 403 "Attention Required!", POST truc tiep treo — da thu 2 lan
// 23/11, khong thu lai) nen trang 1 chay qua form tim kiem cua chinh
// site bang Engine.newBrowser() (mau bixiange — WebView cua app chia se
// cookie trinh duyet, qua duoc challenge). Site UTF-8 nen khong can
// encode GBK nhu bixiange. Trang ket qua cap searchid; cac trang sau la
// URL ASCII thuan, fetch truc tiep:
//   /e/search/result/index.php?page=<0-based>&searchid=<id>
// CHUA kiem chung live duoc tu VM (Cloudflare) — can muse-main kiem
// chung qua device test truoc merge.
//
// Tai len: file config.js, file fetch-helpers.js, file rate-limit.js,
// file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

// So trang lon nhat ma pager ket qua tim kiem quang cao (page param 0-based).
function searchMaxPage(doc) {
    var sel = doc.select("a[href*=\"searchid=\"]");
    var best = 0;
    for (var i = 0; i < sel.size(); i++) {
        var h = String(sel.get(i).attr("href") || "");
        var m = h.match(/[?&]page=(\d+)/);
        if (m) {
            var n = parseInt(m[1], 10);
            if (!isNaN(n) && n > best) best = n;
        }
    }
    return best;
}

function execute(key, page) {
    var k = cleanText(key);
    if (!k) return Response.error("Thiếu từ khoá tìm kiếm.");
    var pRaw = (page === undefined || page === null) ? "" : String(page).replace(/\s/g, "");
    var pn = parseInt(pRaw, 10);
    if (isNaN(pn) || pn < 1) pn = 1;

    var doc = null;
    var searchId = "";

    if (pn > 1) {
        try { searchId = localStorage.getItem("tyshu_searchid") + ""; } catch (e) { searchId = ""; }
        if (!searchId) return Response.error("Hết phiên tìm kiếm, hãy tìm lại từ trang 1.");
        var r = fetchTyDoc(BASE_URL + "/e/search/result/index.php?page=" + (pn - 1) + "&searchid=" + searchId);
        if (r.error) return Response.error(r.error);
        doc = r.doc;
    } else {
        if (typeof Engine === "undefined") {
            return Response.error("Tìm kiếm cần WebView của app (Engine không khả dụng).");
        }
        var b = Engine.newBrowser();
        try {
            b.launch(BASE_URL + "/", 15000);
            b.callJs("(function(){var f=document.querySelector('form#schform')||document.querySelector('form[name=schform]');if(!f){return 'NOFORM';}var i=f.querySelector('input[name=keyboard]');if(!i){return 'NOINPUT';}i.value=" + JSON.stringify(k) + ";f.submit();return 'SUBMITTED';})()", 8000);
            // Trang ket qua ve sau ~0.5-2s; poll thay vi sleep co dinh dai.
            for (var t = 0; t < 10; t++) {
                sleep(600);
                doc = b.html(6000);
                if (!doc) continue;
                var ti = String(doc.select("title").text() || "");
                if (ti.indexOf("搜索") !== -1 || ti.indexOf("信息提示") !== -1) break;
                if (parseBookList(doc).length > 0) break;
            }
            if (doc) {
                var title2 = String(doc.select("title").text() || "");
                if (title2.indexOf("信息提示") !== -1) {
                    return Response.error("Tìm kiếm thất bại — site báo lỗi hoặc giới hạn tần suất tìm kiếm, hãy thử lại sau.");
                }
                var html2 = doc.html() + "";
                var ms = html2.match(/searchid=(\d+)/);
                if (ms) {
                    searchId = ms[1];
                    try { localStorage.setItem("tyshu_searchid", searchId); } catch (e3) {}
                }
            }
        } catch (e4) {
            return Response.error("Lỗi trình duyệt tìm kiếm: " + e4);
        } finally {
            b.close();
        }
    }

    if (!doc) return Response.error("Không đọc được trang kết quả tìm kiếm.");
    var data = parseBookList(doc);
    if (data.length === 0) return Response.error("Không tìm thấy \"" + k + "\"");
    var next = "";
    var mp = searchMaxPage(doc);
    // page param tren URL ket qua la 0-based: trang 1 cua app == index 0.
    if (pn <= mp) next = String(pn + 1);
    return Response.success(data, next);
}
