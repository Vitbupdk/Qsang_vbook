// genre.js — danh sach chuyen muc lay tu thanh dieu huong that tren
// trang chu Gimy (aigm.tv): doc cac link <a> co nhan dung ten chuyen
// muc cua site (電影, 電視劇, 動漫, 綜藝, ...), moi muc tro ve
// search.js voi input la duong dan cua link do. Khong doan URL chuyen
// muc — neu site doi nav thi bao loi tieng Viet ro rang.
// Nap: file config.js, file config-helpers.js, file fetch-helpers.js,
// file rate-limit.js, file safe-first.js, file helper.js.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
load('config.js');
load('config-helpers.js');
load('fetch-helpers.js');
load('rate-limit.js');
load('safe-first.js');
load('helper.js');

function execute() {
    rateLimitDelay(siteOrigin(), 400, 1000);
    var doc = fetchDocWithFallback(BASE_URL + "/", MIRROR_LIST);
    if (!doc) return Response.error("Không tải được trang chủ Gimy: " + BASE_URL + "/");

    var labels = ["電影", "電視劇", "連續劇", "動漫", "動畫", "綜藝", "真人秀", "紀錄片", "陸劇", "韓劇", "美劇", "日劇", "泰劇", "台劇", "港劇", "短劇"];
    var genres = [];
    var seen = {};
    var links = doc.select("a[href]");
    var i = 0;
    for (i = 0; i < links.size(); i++) {
        var el = links.get(i);
        var label = cleanText(el.text());
        if (!label) continue;
        var ok = false;
        var k = 0;
        for (k = 0; k < labels.length; k++) {
            if (label === labels[k]) { ok = true; break; }
        }
        if (!ok) continue;
        var href = String(el.attr("href") || "");
        if (!href || href.indexOf("/play/") !== -1) continue;
        var path = href;
        if (path.indexOf("http") === 0) {
            var m = path.match(/^https?:\/\/[^\/]+(\/.*)$/);
            path = m ? m[1] : path;
        }
        if (!path || path === "/" || seen[path]) continue;
        seen[path] = true;
        genres.push({ title: label, input: path, script: "search.js" });
    }
    if (genres.length === 0) return Response.error("Không đọc được danh mục trên trang chủ Gimy (site có thể đã đổi giao diện)");
    return Response.success(genres);
}
