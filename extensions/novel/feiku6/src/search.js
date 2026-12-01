// search.js — tim kiem cuc bo tren kho SSR trang chu + top ranking (khong vuot Geetest v4).
load('config.js');
load('config-helpers.js');
load('rate-limit.js');
load('helper.js');

function execute(key, page) {
    var pageNum = parseInt(page || "1", 10);
    if (!isNaN(pageNum) && pageNum > 1) {
        return Response.success([], "");
    }

    var kw = cleanText(key || "");
    if (!kw) return Response.success([], "");

    var homeRes = fkFetchHtml(siteOrigin() + "/", siteOrigin() + "/");
    if (!homeRes.ok) return Response.error(homeRes.error);

    var pool = fkParseHomeSection(homeRes.doc, "");
    var seenIndex = {};
    var i = 0;
    for (i = 0; i < pool.length; i++) {
        seenIndex[pool[i].link] = i;
    }

    // Bo sung them top 30 tu API getRanking (khong CAPTCHA); neu gap cooldown 5s thi bo qua im lang.
    var rankRes = fkFetchRanking("sum");
    if (rankRes && rankRes.ok && rankRes.items && rankRes.items.length > 0) {
        for (i = 0; i < rankRes.items.length; i++) {
            fkMergeItem(pool, seenIndex, rankRes.items[i]);
        }
    }

    var lowerKw = kw.toLowerCase();
    var tokens = lowerKw.split(" ");
    var matched = [];
    for (i = 0; i < pool.length; i++) {
        var item = pool[i];
        var hay = (item.name + " " + (item.description || "") + " " + item.link).toLowerCase();
        if (hay.indexOf(lowerKw) !== -1) {
            matched.push(item);
            continue;
        }
        if (tokens.length > 1) {
            var allHit = true;
            var t = 0;
            for (t = 0; t < tokens.length; t++) {
                if (tokens[t] && hay.indexOf(tokens[t]) === -1) {
                    allHit = false;
                    break;
                }
            }
            if (allHit) matched.push(item);
        }
    }

    return Response.success(matched, "");
}
