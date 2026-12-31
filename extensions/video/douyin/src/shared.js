var DY_BASE = "https://www.douyin.com";

function dyId(input) {
    var match = String(input || "").match(/(?:video\/|modal_id=)(\d+)/);
    if (!match && /^\d+$/.test(String(input || ""))) return String(input);
    if (!match) throw new Error("Cần link video Douyin hoặc link jingxuan có modal_id.");
    return match[1];
}

function dyUrl(input) {
    return DY_BASE + "/jingxuan?modal_id=" + dyId(input);
}

function dyBrowser(url) {
    var browser = Engine.newBrowser();
    try {
        browser.setUserAgent(UserAgent.chrome());
        browser.launch(url, 15000);
        return browser;
    } catch (e) {
        browser.close();
        throw e;
    }
}

function dyEval(browser, script) {
    var doc = browser.callJs(script, 5000);
    var text = doc ? String(doc.text()) : "";
    return text ? JSON.parse(text) : null;
}

function dyItem(browser, id) {
    // Douyin embeds the exact requested video in URI-encoded RENDER_DATA.
    var script = "(function(){try{var e=document.querySelector('#RENDER_DATA');if(!e)return 'null';var d=JSON.parse(decodeURIComponent(e.textContent));var v=d.app&&d.app.videoDetail;if(!v||String(v.awemeId)!==" + JSON.stringify(String(id)) + ")return 'null';return JSON.stringify({id:v.awemeId,title:v.desc||v.itemTitle||'',author:v.authorInfo,video:v.video,stats:v.stats,danmaku:v.danmakuControl});}catch(e){return 'null';}})()";
    for (var i = 0; i < 10; i++) {
        var item = dyEval(browser, script);
        if (item && item.video) return item;
        sleep(1000);
    }
    throw new Error("Không lấy được video Douyin. Mở trang nguồn trong vBook để kiểm tra đăng nhập hoặc xác minh.");
}

function dyReadItem(url) {
    var id = dyId(url);
    var browser = dyBrowser(dyUrl(url));
    try { return dyItem(browser, id); }
    finally { browser.close(); }
}

function dyVerifySession(browser, includeAccountId) {
    var profile = dyApi(browser, "/aweme/v1/web/user/profile/self/?device_platform=webapp&aid=6383&channel=channel_pc_web", {
        verifySession: true, includeAccountId: includeAccountId
    });
    return profile.accountId;
}

function dyApi(browser, path, options) {
    options = options || {};
    var verifySession = options.verifySession;
    var request = { credentials: "include" };
    if (options.formBody !== undefined) {
        request.method = "POST";
        request.headers = { "Content-Type": "application/x-www-form-urlencoded" };
        request.body = options.formBody;
    }
    var selectProfile = verifySession ? "var accountId=d.user&&d.user.sec_uid;d={status_code:d.status_code,authenticated:!!accountId};" : "";
    if (verifySession && options.includeAccountId) selectProfile += "d.accountId=String(accountId||'');";
    var script = "(function(){window.__vbookDyApi={pending:true};var ctrl=new AbortController();var timer=setTimeout(function(){ctrl.abort();},12000);var request=" + JSON.stringify(request) + ";request.signal=ctrl.signal;fetch(" + JSON.stringify(path) + ",request).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.text();}).then(function(t){clearTimeout(timer);var d=JSON.parse(t);" + selectProfile + "window.__vbookDyApi={data:d};}).catch(function(e){clearTimeout(timer);window.__vbookDyApi={error:String(e)};});return 'started';})()";
    browser.callJs(script, 2000);
    for (var i = 0; i < 30; i++) {
        sleep(500);
        var result = dyEval(browser, "JSON.stringify(window.__vbookDyApi||{pending:true})");
        if (!result || result.pending) continue;
        if (result.error) throw new Error("Douyin: " + result.error);
        if (verifySession && result.data && (result.data.status_code === 8 ||
            (result.data.status_code === 0 && !result.data.authenticated))) {
            throw new Error("Douyin chưa xác nhận phiên tài khoản. Mở Trang nguồn để kiểm tra đăng nhập.");
        }
        if (!result.data || Number(result.data.status_code) !== 0) throw new Error("Douyin từ chối request. Kiểm tra phiên đăng nhập trong trang nguồn.");
        if (verifySession && !result.data.authenticated) throw new Error("Không xác minh được hồ sơ tài khoản Douyin.");
        return result.data;
    }
    throw new Error("Douyin không trả dữ liệu trong thời gian chờ.");
}

function dyFeedCards(rows) {
    var items = [], seen = {};
    rows.forEach(function (row) {
        if (!row || !row.aweme_id || !row.video || !row.video.play_addr || (row.images && row.images.length)) return;
        if (seen[row.aweme_id]) return;
        seen[row.aweme_id] = true;
        var cover = row.video.cover && row.video.cover.url_list;
        items.push({ name: String(row.desc || "Douyin"), cover: cover && cover.length ? String(cover[0]) : "", link: dyUrl(row.aweme_id), description: String(row.author && row.author.nickname || ""), type: "short" });
    });
    return items;
}

function dyEscape(text) {
    return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function dyCover(video) {
    if (!video) return "";
    return String(video.cover || (video.coverUrlList && video.coverUrlList[0]) || video.originCover || "");
}

function dyResolution(width, height) {
    width = Number(width) || 0;
    height = Number(height) || 0;
    return width > 0 && height > 0 ? Math.min(width, height) : Math.max(width, height, 0);
}

function dyTrackLabel(variant) {
    return variant.resolution === "0" ? "MP4" : "MP4 " + variant.resolution + "p";
}

function dyVariants(video) {
    var rates = video.bitRateList || [], byResolution = {};
    var originalResolution = dyResolution(video.width, video.height);
    for (var i = 0; i < rates.length; i++) {
        var rate = rates[i];
        if (rate.isH265 || !rate.playAddr || !rate.playAddr.length) continue;
        var resolution = String(dyResolution(rate.width, rate.height) || originalResolution);
        var bitrate = Number(rate.bitRate || rate.bitrate || rate.bit_rate) || 0;
        var existing = byResolution[resolution];
        if (!existing || bitrate > existing.bitrate) {
            byResolution[resolution] = { resolution: resolution, height: String(rate.height || video.height || 0), bitrate: bitrate, urls: rate.playAddr };
        }
    }
    var variants = Object.keys(byResolution).map(function (resolution) { return byResolution[resolution]; });
    if (!variants.length && video.playAddr && video.playAddr.length) {
        variants.push({ resolution: String(originalResolution), height: String(video.height || 0), bitrate: 0, urls: video.playAddr });
    }
    variants.sort(function (a, b) { return Number(b.resolution) - Number(a.resolution); });
    return variants;
}

function dyStream(variant) {
    var headers = { "Referer": DY_BASE + "/", "User-Agent": UserAgent.chrome(), "Range": "bytes=0-127" };
    for (var i = 0; i < variant.urls.length; i++) {
        var entry = variant.urls[i];
        var url = String(entry.src || entry || "");
        if (url.indexOf("//") === 0) url = "https:" + url;
        if (url.indexOf("https://") !== 0) continue;
        var response = fetch(url, { headers: headers, timeout: 12000 });
        if (response.ok && (Number(response.status) === 200 || Number(response.status) === 206)) return url;
    }
    throw new Error("Không tải được nguồn MP4 Douyin. Thử mở lại video hoặc chọn chất lượng khác.");
}

function dyDanmaku(browser, item, deadline) {
    if (!item.danmaku || !item.danmaku.enableDanmaku || !item.danmaku.danmakuCnt) return [];
    var key = "douyin.danmaku.v1." + item.id;
    var cached = cacheStorage.getItem(key);
    if (cached) {
        try { var saved = JSON.parse(String(cached)); if (Date.now() - saved.time < 600000) return saved.items; } catch (e) {}
    }
    // Douyin clamps each request to 32 seconds and returns overlapping ranges.
    var script = "(function(){var next=0,count=Math.ceil(" + Number(item.video.duration) + "/32000),done=0,failed=0,items=[],seen={};window.__vbookDyDanmaku={pending:true,done:0,count:count};window.__vbookDyDanmakuPartial=items;function get(n){var c=new AbortController(),t=setTimeout(function(){c.abort();},10000);return fetch('/aweme/v1/web/danmaku/get_v2/?device_platform=webapp&aid=6383&item_id=" + item.id + "&start_time='+n*32000+'&end_time='+(n+1)*32000,{credentials:'include',signal:c.signal}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(function(j){if(j.status_code!==0)throw Error('Douyin '+j.status_code);(j.danmaku_list||[]).forEach(function(d){var id=String(d.danmaku_id);if(seen[id]||!d.text||items.length>=20000)return;seen[id]=true;items.push({timeMs:Number(d.offset_time),text:String(d.text),mode:'scroll',color:'#FFFFFF'});});}).finally(function(){clearTimeout(t);});}function worker(){var n=next++;if(n>=count)return Promise.resolve();return get(n).catch(function(){return get(n);}).catch(function(){failed++;}).then(function(){done++;window.__vbookDyDanmaku={pending:true,done:done,count:count};return worker();});}Promise.all([worker(),worker(),worker(),worker()]).then(function(){items.sort(function(a,b){return a.timeMs-b.timeMs;});window.__vbookDyDanmaku={items:items,failed:failed};});return 'started';})()";
    browser.callJs(script, 2000);
    for (var i = 0; i < 120 && (deadline === undefined || Date.now() < deadline); i++) {
        sleep(500);
        var result = dyEval(browser, "JSON.stringify(window.__vbookDyDanmaku||{pending:true})");
        if (!result || result.pending) continue;
        if (result.failed) Log.log("Douyin: chưa tải được " + result.failed + " đoạn đạn mạc.");
        else cacheStorage.setItem(key, JSON.stringify({ time: Date.now(), items: result.items }));
        return result.items || [];
    }
    Log.log("Douyin: hết thời gian tải đạn mạc; giữ các đoạn đã tải, không cache bản thiếu.");
    var partial = dyEval(browser, "JSON.stringify((window.__vbookDyDanmakuPartial||[]).slice().sort(function(a,b){return a.timeMs-b.timeMs;}))");
    return partial || [];
}

function dyListing(browser) {
    var doc = browser.html(1000);
    var items = [];
    doc.select(".discover-video-card-item").forEach(function (el) {
        var id = String(el.attr("data-aweme-id")), img = el.select("img").first();
        if (!id || !img || !img.attr("alt")) return;
        items.push({ name: String(img.attr("alt")), cover: String(img.attr("src")), link: dyUrl(id), description: String(el.text()) });
    });
    if (items.length || doc.select(".search-result-card").isEmpty()) return items;
    // Search cards have no link/id attribute; the video lives in their React props.
    var script = "(function(){var out=[];document.querySelectorAll('.search-result-card').forEach(function(e){var k=Object.keys(e).filter(function(k){return k.indexOf('__reactFiber')===0;})[0],f=e[k];for(var n=0;n<10&&f;n++,f=f.return){var p=f.memoizedProps,v=p&&p.data&&p.data.awemeInfo;if(!v||!v.awemeId||!v.video)continue;var video=v.video;out.push({name:v.desc||v.itemTitle||'Douyin',cover:video.cover||(video.coverUrlList&&video.coverUrlList[0])||'',link:'https://www.douyin.com/jingxuan?modal_id='+v.awemeId,description:v.authorInfo&&v.authorInfo.nickname||''});break;}});return JSON.stringify(out);})()";
    return dyEval(browser, script) || [];
}
