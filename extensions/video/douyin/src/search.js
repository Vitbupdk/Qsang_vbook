load('shared.js');
function execute(query, page) {
    var browser = null;
    try {
        query = String(query || "").replace(/^\s+|\s+$/g, "");
        if (/^(?:https?:\/\/)?(?:www\.)?douyin\.com\/(?:video\/|jingxuan\?)/.test(query) || /^\d+$/.test(query)) {
            var item = dyReadItem(query);
            return dyShortResults([{ name: item.title, cover: dyCover(item.video), link: dyUrl(query), description: String(item.author && item.author.nickname || "Douyin") }], "");
        }
        if (query === "/follow") {
            var followToken = page && String(page).indexOf("{") === 0 ? JSON.parse(page) : {};
            var cursor = String(followToken.followCursor || "0"), level = String(followToken.level || "0");
            browser = dyBrowser(DY_BASE + "/follow");
            sleep(5000);
            dyVerifySession(browser);
            var feed = dyApi(browser, "/aweme/v1/web/follow/feed/?device_platform=webapp&aid=6383&cursor=" + encodeURIComponent(cursor) + "&level=" + encodeURIComponent(level) + "&count=20&pull_type=0&aweme_ids=&room_ids=");
            var followItems = dyFeedCards((feed.data || []).map(function (entry) { return entry.aweme; }));
            var nextCursor = String(feed.cursor == null ? cursor : feed.cursor), nextLevel = String(feed.level == null ? level : feed.level);
            var nextFollow = feed.has_more && (nextCursor !== cursor || nextLevel !== level) ? JSON.stringify({ followCursor: nextCursor, level: nextLevel }) : "";
            return Response.success(followItems, nextFollow);
        }
        if (page && String(page).indexOf("{") === 0) {
            var token = JSON.parse(page), raw = cacheStorage.getItem(token.key);
            if (!raw) return Response.error("Danh sách đã hết hạn. Tải lại trang đầu.");
            var snapshot = JSON.parse(String(raw));
            if (snapshot.query !== query) return Response.error("Danh sách tìm kiếm không khớp. Tải lại trang đầu.");
            var offset = Number(token.offset);
            return dyShortResults(snapshot.items.slice(offset, offset + 20), offset + 20 < snapshot.items.length ? JSON.stringify({ key: token.key, offset: offset + 20 }) : "");
        }
        var target = query.indexOf("/jingxuan") === 0 ? DY_BASE + query : DY_BASE + "/search/" + encodeURIComponent(query);
        browser = dyBrowser(target);
        var items = [], seen = {}, stagnant = 0;
        var deadline = Date.now() + 20000;
        for (var i = 0; i < 20 && Date.now() < deadline; i++) {
            var before = items.length;
            dyListing(browser).forEach(function (item) {
                if (!seen[item.link]) { seen[item.link] = true; items.push(item); }
            });
            if (items.length >= 40) break;
            if (items.length) {
                stagnant = before === items.length ? stagnant + 1 : 0;
                if (stagnant >= 3) break;
                browser.callJs("(function(){document.querySelectorAll('div,main,section').forEach(function(e){if(e.clientHeight>200&&e.scrollHeight>e.clientHeight+100&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=e.scrollHeight;});window.scrollTo(0,document.body.scrollHeight);return 'scrolled';})()",1000);
                sleep(1500);
            } else sleep(1000);
        }
        if (!items.length) return Response.error("Douyin chưa trả danh sách. Kiểm tra trang nguồn trong vBook; có thể tìm bằng link video hoặc ID.");
        var next = "";
        if (items.length > 20) {
            var key = "douyin.list." + Date.now();
            cacheStorage.setItem(key, JSON.stringify({ query: query, items: items }));
            next = JSON.stringify({ key: key, offset: 20 });
        }
        return dyShortResults(items.slice(0,20), next);
    } catch (e) { return Response.error(String(e)); }
    finally { if (browser) browser.close(); }
}

function dyShortResults(items, next) {
    items.forEach(function (item) { item.type = "short"; });
    return Response.success(items, next);
}
