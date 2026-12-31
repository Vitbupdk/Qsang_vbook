/* Google/Bing adapters adapted from SmartSub main/service (MIT).
 * Copyright (c) 2024 Lin Xiaodong
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

var HG_TRANSLATE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";

function bingSession(refresh) {
    var key = "hongguo-bing-session-v2";
    var saved = cacheStorage.getItem(key);
    if (saved && !refresh) {
        var session = JSON.parse(String(saved));
        if (Date.now() - session.time < 50 * 60 * 1000) return session;
    }
    var response = fetch("https://www.bing.com/translator?from=auto-detect&to=vi", {
        headers: { "User-Agent": HG_TRANSLATE_UA }, timeout: 10000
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
            headers: { "User-Agent": HG_TRANSLATE_UA, "Referer": "https://www.bing.com/translator", "Content-Type": "application/x-www-form-urlencoded" },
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

function googleText(text) {
    // Google GTX fallback; one cue per request, no audio/TTS.
    var response = fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=" + encodeURIComponent(text), { timeout: 10000, headers: { "User-Agent": HG_TRANSLATE_UA } });
    if (!response.ok) throw new Error("Google Translate HTTP " + response.status);
    var json = response.json();
    if (!json || !Array.isArray(json[0])) throw new Error("Google trả dữ liệu dịch không hợp lệ.");
    return json[0].map(function (part) { return part[0] || ""; }).join("");
}

// Chrome returns one item per q, avoiding numbered markers being translated away.
function googleTexts(texts) {
    var query = "client=dict-chrome-ex&sl=auto&tl=vi";
    texts.forEach(function(text) { query += "&q=" + encodeURIComponent(text); });
    try {
        if (query.length > 6000) throw new Error("Google Chrome: câu vượt giới hạn truy vấn.");
        for (var attempt = 0; attempt < 2; attempt++) {
            var response = fetch("https://translate.googleapis.com/translate_a/t?" + query,
                {timeout:10000, headers:{"User-Agent":HG_TRANSLATE_UA}});
            if (!response.ok) throw new Error("Google Chrome HTTP " + response.status);
            var data = response.json();
            if (!Array.isArray(data) || data.length !== texts.length) throw new Error("Google Chrome trả sai số câu.");
            var result = [], empty = false;
            data.forEach(function(item) {
                var text = typeof item === "string" ? item : Array.isArray(item) ? item[0] : null;
                if (typeof text !== "string") throw new Error("Google Chrome trả cấu trúc không hợp lệ.");
                if (!text.trim()) empty = true;
                result.push(text);
            });
            if (!empty) return result;
            if (attempt) throw new Error("Google Chrome trả câu rỗng.");
        }
    } catch (error) {
        console.log("Hongguo: chuyển Google Chrome sang GTX. " + String(error.message || error));
    }
    // Still Google, never silently substitute another translation provider.
    return texts.map(function(text) {
        var translated = googleText(text);
        if (!translated.trim()) throw new Error("Google GTX trả câu rỗng.");
        return translated;
    });
}

function translateCues(cues, provider) {
    var budget = provider ? 8000 : 15000;
    provider = provider || "google";
    var providerName = provider === "bing" ? "Bing" : "Google";
    var translated = [], start = Date.now(), position = 0;
    while (position < cues.length) {
        var begin = position, lines = [], length = 0;
        while (position < cues.length && lines.length < 40) {
            var content = cues[position].content.replace(/\s+/g, " ");
            var line = provider === "bing" ? "[" + (position + 1) + "] " + content : content;
            if (line.length > 2400) throw new Error("Một câu phụ đề quá dài để dịch miễn phí.");
            var cost = provider === "bing" ? line.length + 1 : encodeURIComponent(line).length + 3;
            if (lines.length && length + cost > (provider === "bing" ? 2400 : 5900)) break;
            lines.push(line);
            length += cost;
            position++;
        }
        var source = provider === "bing" ? lines.join("\n") : JSON.stringify(lines);
        var key = provider + "-vi-v2-" + CryptoJS.SHA256(source).toString();
        var cached = cacheStorage.getItem(key);
        var texts;
        if (cached) {
            texts = JSON.parse(String(cached));
        } else {
            if (Date.now() - start > budget) throw new Error("Đã dịch " + begin + "/" + cues.length + " câu và lưu tiến độ. Mở lại video để dịch tiếp với " + providerName + ".");
            if (provider === "google") {
                texts = googleTexts(lines);
            } else {
                var output = bingText(source);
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
            }
            cacheStorage.setItem(key, JSON.stringify(texts));
            sleep(200);
        }
        for (var j = 0; j < texts.length; j++) translated.push({ from: cues[begin + j].from, to: cues[begin + j].to, content: texts[j] });
    }
    return translated;
}


function translateHongguoDanmaku(cues, provider, deadline) {
    if (provider === 'vp') {
        var known = Object.create(null);
        deadline = deadline || Date.now() + 8000;
        return cues.map(function(cue) {
            var text = cue.content;
            if (known[text] === undefined) {
                if (/[\u3400-\u9fff\uf900-\ufaff]/.test(text)) {
                    if (Date.now() >= deadline) throw new Error('Hết thời gian dịch VietPhrase.');
                    var result = Qt.translate(text, 'vp', {first_capitalize: true});
                    var vietnamese = result && String(result.translateText || '').trim();
                    if (!vietnamese) throw new Error('VietPhrase không trả bản dịch.');
                    known[text] = vietnamese;
                } else known[text] = text;
            }
            return {from:cue.from, to:cue.to, content:known[text]};
        });
    }
    return translateCues(cues, provider);
}
