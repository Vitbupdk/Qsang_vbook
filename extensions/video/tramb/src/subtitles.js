function readCues(url) {
    var response = fetch(absoluteUrl(url), { headers: { "Referer": BASE_URL + "/", "User-Agent": BILI_UA }, timeout: 10000 });
    if (!response.ok) throw new Error("Phụ đề HTTP " + response.status);
    var body = response.json().body;
    if (!body || !body.length) throw new Error("Phụ đề không có lời thoại.");
    for (var i = 0; i < body.length; i++) {
        if (!isFinite(Number(body[i].from)) || !isFinite(Number(body[i].to)) || Number(body[i].from) < 0 || Number(body[i].to) <= Number(body[i].from) || typeof body[i].content !== "string") {
            throw new Error("Dữ liệu thời gian/lời thoại phụ đề không hợp lệ.");
        }
    }
    return body;
}

function vttTime(seconds) {
    var ms = Math.round(Number(seconds) * 1000);
    function pad(value, size) { return ("000" + value).slice(-size); }
    return pad(Math.floor(ms / 3600000), 2) + ":" + pad(Math.floor(ms / 60000) % 60, 2) + ":" + pad(Math.floor(ms / 1000) % 60, 2) + "." + pad(ms % 1000, 3);
}

function vttTrack(cues, label, language) {
    var text = "WEBVTT\n\n";
    for (var i = 0; i < cues.length; i++) {
        var content = cues[i].content.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r/g, "").replace(/\n\s*\n/g, "\n");
        text += (i + 1) + "\n" + vttTime(cues[i].from) + " --> " + vttTime(cues[i].to) + "\n" + content + "\n\n";
    }
    var url = "data:text/vtt;charset=utf-8;base64," + CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(text));
    return { data: url, type: "vtt", label: label, language: language, selected: false };
}

function googleText(text) {
    // Same free text endpoint as SmartSub/main/service/googleFree.ts; no audio/TTS.
    var response = fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=" + encodeURIComponent(text), { timeout: 10000, headers: { "User-Agent": BILI_UA } });
    if (!response.ok) throw new Error("Google Translate HTTP " + response.status);
    var json = response.json();
    if (!json || !Array.isArray(json[0])) throw new Error("Google trả dữ liệu dịch không hợp lệ.");
    return json[0].map(function (part) { return part[0] || ""; }).join("");
}

function translateCues(cues, provider, skipCache) {
    if (provider === "vp") {
        var known = {};
        return cues.map(function (cue) {
            var text = cue.content;
            if (/[\u3400-\u9fff]/.test(text)) {
                var key = "$" + text;
                if (!Object.prototype.hasOwnProperty.call(known, key)) {
                    var result = Qt.translate(text, "vp", { first_capitalize: true });
                    var translatedText = String(result && result.translateText || "");
                    if (!translatedText.trim()) throw new Error("VietPhrase không trả bản dịch.");
                    known[key] = translatedText;
                }
                text = known[key];
            }
            return { from: cue.from, to: cue.to, content: text };
        });
    }
    var budget = provider ? 8000 : 15000;
    provider = provider || "google";
    var providerName = provider === "bing" ? "Bing" : "Google";
    var translated = [], start = Date.now(), position = 0;
    while (position < cues.length) {
        var begin = position, lines = [], length = 0;
        while (position < cues.length && lines.length < 40) {
            var line = "[" + (position + 1) + "] " + cues[position].content.replace(/\s+/g, " ");
            if (line.length > 2400) throw new Error("Một câu phụ đề quá dài để dịch miễn phí.");
            if (lines.length && length + line.length > 2400) break;
            lines.push(line);
            length += line.length + 1;
            position++;
        }
        var source = lines.join("\n");
        var key = skipCache ? "" : provider + "-vi-v1-" + CryptoJS.SHA256(source).toString();
        var cached = key && cacheStorage.getItem(key);
        var texts;
        if (cached) {
            texts = JSON.parse(String(cached));
        } else {
            if (Date.now() - start > budget) throw new Error("Đã dịch " + begin + "/" + cues.length + " câu và lưu tiến độ. Mở lại video để dịch tiếp với " + providerName + ".");
            var output = provider === "bing" ? bingText(source) : googleText(source);
            var expression = /\[\s*(\d+)\s*\]\s*([\s\S]*?)(?=\[\s*\d+\s*\]|$)/g;
            var match, numbers = [];
            texts = [];
            while ((match = expression.exec(output)) !== null) {
                numbers.push(Number(match[1]));
                texts.push(match[2].replace(/^\s+|\s+$/g, ""));
            }
            if (texts.length !== lines.length) throw new Error(providerName + " làm thay đổi số câu; chưa ghép bản dịch để tránh lệch phụ đề. Thử lại hoặc chọn nguồn gốc.");
            for (var k = 0; k < texts.length; k++) {
                if (!texts[k] || numbers[k] !== begin + k + 1) throw new Error(providerName + " trả thứ tự câu không hợp lệ; hãy chọn nguồn gốc.");
            }
            if (key) cacheStorage.setItem(key, JSON.stringify(texts));
            sleep(200);
        }
        for (var j = 0; j < texts.length; j++) translated.push({ from: cues[begin + j].from, to: cues[begin + j].to, content: texts[j] });
    }
    return translated;
}

function buildSubtitles(episode, translationId, subtitleId, provider, preferVietPhrase) {
    var list = subtitleList(episode), result = [], translated = false, originalSelected = false;
    var autoVietPhrase = preferVietPhrase && !translationId && !subtitleId ? vietPhraseSubtitle(list) : null;
    for (var i = 0; i < list.length; i++) {
        var subtitle = list[i];
        if (!subtitle.subtitle_url) continue;
        var selected = translationId && !translated && (subtitle.lan === translationId || String(subtitle.id_str || subtitle.id) === translationId);
        var original = subtitleId && !originalSelected && (subtitleId === "auto" || subtitle.lan === subtitleId || String(subtitle.id_str || subtitle.id) === subtitleId);
        // Explicit sources only need the chosen language (and its translation).
        if ((translationId || subtitleId) && !selected && !original) continue;
        try {
            var cues = readCues(subtitle.subtitle_url);
            if (selected || subtitle === autoVietPhrase) {
                var useVietPhrase = provider === "vp" || subtitle === autoVietPhrase;
                var label = useVietPhrase ? "Tiếng Việt · QT VietPhrase" : "Tiếng Việt · Google (dịch máy)";
                try {
                    result.unshift(vttTrack(translateCues(cues, useVietPhrase ? "vp" : undefined), label, "vi"));
                    translated = true;
                } catch (error) {
                    if (selected) throw error;
                }
            }
            var track = vttTrack(cues, subtitle.lan_doc || subtitle.lan || "Gốc", String(subtitle.lan || "").replace(/^ai-/, ""));
            if (original) { track.selected = true; originalSelected = true; }
            result.push(track);
        } catch (error) {
            if (selected || original) throw error;
        }
    }
    if (translationId && !translated) throw new Error("Không còn phụ đề đã chọn; mở lại danh sách nguồn hoặc kiểm tra đăng nhập.");
    if (subtitleId && !originalSelected) throw new Error("Không có phụ đề gốc đã chọn; mở lại danh sách nguồn để cập nhật.");
    // Like yt, prefer Vietnamese subtitles; an explicitly requested translation wins.
    for (var j = 0; j < result.length; j++) {
        if (subtitleId ? !result[j].selected : !/^vi(?:-|$)/i.test(result[j].language)) continue;
        var preferred = result.splice(j, 1)[0];
        preferred.selected = true;
        result.unshift(preferred);
        break;
    }
    return result;
}
