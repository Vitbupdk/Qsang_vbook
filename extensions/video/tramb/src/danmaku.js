function bingSession(refresh) {
    var key = "bili-bing-session-v1";
    var saved = cacheStorage.getItem(key);
    if (saved && !refresh) {
        var session = JSON.parse(String(saved));
        if (Date.now() - session.time < 50 * 60 * 1000) return session;
    }
    var response = fetch("https://www.bing.com/translator?from=auto-detect&to=vi", {
        headers: { "User-Agent": BILI_UA }, timeout: 10000
    });
    if (!response.ok) throw new Error("Bing HTTP " + response.status);
    var html = response.text();
    var ig = html.match(/"ig":"([A-Z0-9]+)"/i);
    var iid = html.match(/data-iid="([^"]+)"/);
    var params = html.match(/params_AbusePreventionHelper\s*=\s*(\[[^\]]+\])/);
    if (!ig || !iid || !params) throw new Error("Không lấy được phiên Bing. Thử mở lại video hoặc dùng bản dịch Google.");
    var values = JSON.parse(params[1]);
    if (!values[0] || !values[1]) throw new Error("Phiên Bing không hợp lệ.");
    var result = { ig: ig[1], iid: iid[1], key: String(values[0]), token: String(values[1]), time: Date.now() };
    cacheStorage.setItem(key, JSON.stringify(result));
    return result;
}

function bingText(text) {
    for (var attempt = 0; attempt < 2; attempt++) {
        var session = bingSession(attempt > 0);
        var response = fetch("https://www.bing.com/ttranslatev3?isVertical=1&IG=" + encodeURIComponent(session.ig) + "&IID=" + encodeURIComponent(session.iid), {
            method: "POST", timeout: 10000,
            headers: { "User-Agent": BILI_UA, "Referer": "https://www.bing.com/translator", "Content-Type": "application/x-www-form-urlencoded" },
            body: "fromLang=auto-detect&to=vi&text=" + encodeURIComponent(text) + "&key=" + encodeURIComponent(session.key) + "&token=" + encodeURIComponent(session.token)
        });
        if (attempt === 0 && (response.status === 401 || response.status === 403)) continue;
        if (!response.ok) throw new Error("Bing Translate HTTP " + response.status);
        var json = response.json();
        if (attempt === 0 && json.statusCode === 205) continue;
        var translations = json[0] && json[0].translations;
        if (!translations || !translations[0] || typeof translations[0].text !== "string" || !translations[0].text.trim()) throw new Error("Bing trả dữ liệu dịch không hợp lệ.");
        return translations[0].text;
    }
    throw new Error("Phiên Bing hết hạn. Thử mở lại video hoặc dùng bản dịch Google.");
}

function readDanmaku(cid) {
    if (!/^\d+$/.test(String(cid))) throw new Error("Mã video danmaku không hợp lệ.");
    var limit = 20;
    var key = "bili-danmaku-v3-" + cid + "-" + limit;
    var cached = cacheStorage.getItem(key);
    if (cached) {
        var snapshot = JSON.parse(String(cached));
        if (Date.now() - snapshot.time < 60 * 60 * 1000) return snapshot.cues;
    }
    // Public XML comment pool; does not require forwarding the account cookie.
    var response = fetch(API_URL + "/x/v1/dm/list.so?oid=" + cid, {
        headers: { "Referer": BASE_URL + "/", "User-Agent": BILI_UA }, timeout: 10000
    });
    if (!response.ok) throw new Error("Danmaku HTTP " + response.status);
    var text = response.text();
    if (!/<i[\s>]/.test(text)) throw new Error("Bilibili không trả danh sách danmaku hợp lệ.");
    var rows = [], seen = {};
    Html.parse(text).select("d[p]").forEach(function (el) {
        var parts = el.attr("p").split(",");
        var time = Number(parts[0]);
        var content = el.text().replace(/\s+/g, " ").trim();
        if (!parts[0].trim() || !isFinite(time) || time < 0 || !/^[1-6]$/.test(parts[1]) || !content || content.length > 300) return;
        var color = parseInt(parts[3], 10);
        if (!isFinite(color) || color < 0 || color > 16777215) color = 16777215;
        var mode = parts[1] === "4" ? "bottom" : parts[1] === "5" ? "top" : "scroll";
        var identity = JSON.stringify([time, content, color, mode]);
        if (seen[identity]) return;
        seen[identity] = true;
        rows.push({ from: time, content: content, color: color, mode: mode });
    });
    rows.sort(function (a, b) { return a.from - b.from; });
    // Sample the timeline for translation; native danmaku rendering handles overlap and duration.
    var cues = [];
    for (var i = 0; i < Math.min(limit, rows.length); i++) {
        var index = rows.length > limit ? Math.floor(i * (rows.length - 1) / (limit - 1)) : i;
        cues.push(rows[index]);
    }
    if (!cues.length) throw new Error("Tập này không có danmaku văn bản trong danh sách Bilibili trả về. Hãy chọn nguồn phát thường.");
    cacheStorage.setItem(key, JSON.stringify({ time: Date.now(), cues: cues }));
    return cues;
}

function originalDanmakuTracks(cid) {
    if (!/^\d+$/.test(String(cid))) throw new Error("Mã video danmaku không hợp lệ.");
    return [
        {
            data: API_URL + "/x/v2/dm/web/seg.so?type=1&oid=" + cid + "&segment_index={index}",
            type: "bilibili-proto", segment: 360, label: "Danmaku gốc · Theo đoạn"
        },
        {
            data: API_URL + "/x/v1/dm/list.so?oid=" + cid,
            type: "bilibili", label: "Danmaku gốc · XML dự phòng"
        }
    ];
}

function liveDanmakuTracks(messages, provider) {
    // Both tracks use the same snapshot. Keep timestamps out of translated text.
    function track(rows, label) {
        var cues = rows.map(function (row, index) {
            var timeline = messages[index].timeline;
            var stamp = timeline ? "[" + timeline.slice(11) + " UTC+8] " : "";
            return { time: 1 + index * 2, text: stamp + row.content, mode: "scroll", color: "#FFFFFF" };
        });
        return { label: label, type: "json", data: JSON.stringify(cues) };
    }
    var original = track(messages, "Tin gần đây · Gốc");
    var service = provider || "vp";
    try {
        var translated = translateCues(messages, service, true);
        var vietnamese = track(translated, "Tin gần đây · Tiếng Việt · " + danmakuProviderName(service));
        return provider ? [vietnamese, original] : [original, vietnamese];
    } catch (error) {
        if (provider) original.label += " · Không dịch được bằng " + danmakuProviderName(service);
        return [original];
    }
}

function buildDanmakuTrack(cid, provider) {
    if (provider !== "google" && provider !== "bing" && provider !== "vp") throw new Error("Dịch vụ dịch danmaku không hợp lệ.");
    var original = readDanmaku(cid);
    var cues = translateCues(original, provider);
    if (cues.length !== original.length) throw new Error("Số bình luận dịch không khớp nguồn.");
    var comments = cues.map(function(cue, index) {
        return { time: original[index].from, text: cue.content, color: original[index].color, mode: original[index].mode };
    });
    return { data: JSON.stringify(comments), type: "json", label: "Danmaku tiếng Việt · " + danmakuProviderName(provider) + (provider === "vp" ? "" : " (dịch máy)") };
}

function danmakuProviderName(provider) {
    return provider === "vp" ? "QT VietPhrase" : provider === "bing" ? "Bing" : "Google";
}
