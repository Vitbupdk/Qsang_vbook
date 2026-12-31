function dySubtitleSources(browser, item) {
    var result = [], seen = {};
    function add(url, language, format) {
        url = String(url || "");
        if (url.indexOf("//") === 0) url = "https:" + url;
        if (!/^https?:\/\//.test(url) || seen[url]) return;
        seen[url] = true;
        result.push({ data: url, language: String(language || ""), type: /srt/i.test(String(format || url)) ? "srt" : "vtt" });
    }
    // Same subtitleInfos schema as the supplied TikTok reference, when available.
    (item.video.subtitleInfos || []).forEach(function (row) {
        add(row.Url || row.url || row.urlList && row.urlList[0], row.LanguageCodeName || row.languageCodeName || row.language, row.Format || row.format);
    });
    // DOM tracks must belong to the requested video rather than a feed neighbour.
    var tracks = dyEval(browser, "(function(){return JSON.stringify(Array.from(document.querySelectorAll('video track[src]')).filter(function(t){if(t.kind!=='subtitles'&&t.kind!=='captions')return false;var p=t.closest('[data-aweme-id]');return p&&p.getAttribute('data-aweme-id')===" + JSON.stringify(String(item.id)) + ";}).map(function(t){return {url:t.src,language:t.srclang};}));})()") || [];
    tracks.forEach(function (track) { add(track.url, track.language, ""); });
    return result;
}

function dyCueTime(value) {
    var parts = value.replace(",", ".").split(":"), seconds = 0;
    for (var i = 0; i < parts.length; i++) seconds = seconds * 60 + Number(parts[i]);
    return Math.round(seconds * 1000);
}

function dySubtitleCues(text) {
    var result = [];
    String(text).replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n\s*\n/).forEach(function (block) {
        var lines = block.split("\n");
        if (/^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0])) return;
        for (var i = 0; i < lines.length; i++) {
            var match = lines[i].match(/^((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{3})(?:\s|$)/);
            if (!match) continue;
            var from = dyCueTime(match[1]), to = dyCueTime(match[2]);
            var content = lines.slice(i + 1).join("\n").trim();
            if (to <= from || !content) throw new Error("Phụ đề có mốc thời gian hoặc nội dung không hợp lệ.");
            result.push({ from: from, to: to, text: Html.parse(content).text() });
            break;
        }
    });
    if (!result.length) throw new Error("Nguồn phụ đề không phải SRT/VTT có lời thoại.");
    return result;
}

function dyVttTime(ms) {
    function pad(value, size) { return ("000" + value).slice(-size); }
    return pad(Math.floor(ms / 3600000), 2) + ":" + pad(Math.floor(ms / 60000) % 60, 2) + ":" + pad(Math.floor(ms / 1000) % 60, 2) + "." + pad(ms % 1000, 3);
}

function dyVttTrack(cues, texts, label, language, selected) {
    var text = "WEBVTT\n\n";
    for (var i = 0; i < cues.length; i++) text += (i + 1) + "\n" + dyVttTime(cues[i].from) + " --> " + dyVttTime(cues[i].to) + "\n" + dyEscape(texts[i]) + "\n\n";
    return { data: "data:text/vtt;charset=utf-8;base64," + CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(text)), type: "vtt", label: label, language: language, selected: selected };
}

function dySubtitles(browser, item, provider, deadline) {
    var mode = typeof SUBTITLE_MODE === "undefined" ? "Tiếng Việt" : String(SUBTITLE_MODE);
    if (mode === "Tắt") return [];
    var sources = dySubtitleSources(browser, item);
    var tracks = sources.map(function (source) {
        return { data: source.data, type: source.type, language: source.language, label: "Phụ đề gốc · " + (source.language || "Douyin"), selected: /^vi(?:-|$)/i.test(source.language) };
    });
    if (!sources.length || mode === "Gốc" || provider === "original" || sources.some(function (source) { return /^vi(?:-|$)/i.test(source.language); })) return tracks;
    var source = sources[0];
    if (provider === "vp") {
        source = sources.filter(function (entry) { return /^(?:zh|chi|zho|cmn|yue)(?:[-_]|$)|Chinese|中文/i.test(entry.language); })[0] ||
            sources.filter(function (entry) { return !entry.language || entry.language === "und"; })[0];
        if (!source) return tracks;
    }
    try {
        var response = fetch(source.data, { headers: { "User-Agent": UserAgent.chrome(), "Referer": DY_BASE + "/" }, timeout: dyTranslateTimeout(deadline) });
        if (!response.ok) throw new Error("Phụ đề HTTP " + response.status);
        var cues = dySubtitleCues(response.text());
        var original = cues.map(function (cue) { return cue.text; });
        var texts = dyTranslateTexts(original, provider, deadline);
        if (provider === "vp" && !texts.some(function (text, index) { return text !== original[index]; })) return tracks;
        var label = provider === "vp" ? "QT–VietPhrase" : (provider === "bing" ? "Bing" : "Google") + " (dịch máy)";
        tracks.unshift(dyVttTrack(cues, texts, "Tiếng Việt · " + label, "vi", true));
    } catch (e) { Log.log("Douyin: giữ phụ đề gốc vì dịch lỗi hoặc quá thời gian: " + String(e)); }
    return tracks;
}
