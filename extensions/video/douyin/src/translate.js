/* Google/Bing adapters adapted from buxuku/SmartSub main/service/{googleFree,bingFree}.ts.
MIT License

Copyright (c) 2024  Lin Xiaodong

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

function dyProvider() {
    var value = typeof TRANSLATE_PROVIDER === "undefined" ? "Google" : String(TRANSLATE_PROVIDER);
    if (value === "QT–VietPhrase") return "vp";
    return value === "Bing" ? "bing" : value === "Gốc" ? "original" : "google";
}

function dyVietPhrase(text) {
    if (!/[\u3400-\u9fff]/.test(text)) return text;
    if (typeof Qt === "undefined" || !Qt) throw new Error("QT–VietPhrase chưa sẵn sàng.");
    var result = Qt.translate(text, "vp", {first_capitalize: true});
    var output = result ? String(result.translateText || "").trim() : "";
    if (!output) throw new Error("QT–VietPhrase chưa trả bản dịch.");
    return output;
}

function dyLocalDanmaku(items, deadline) {
    if (!items.length || (typeof DANMAKU_LANGUAGE !== "undefined" && String(DANMAKU_LANGUAGE) === "Gốc") ||
        typeof Qt === "undefined" || !Qt) return [];

    var result = [], known = {}, translatedAny = false;
    for (var i = 0; i < items.length; i++) {
        if (deadline !== undefined && Date.now() >= deadline) break;
        var row = items[i], text = String(row.text), key = "$" + text;
        if (!Object.prototype.hasOwnProperty.call(known, key)) {
            known[key] = text;
            if (/[\u3400-\u9fff]/.test(text)) {
                known[key] = "";
                try {
                    var output = dyVietPhrase(text);
                    if (output !== text.trim()) known[key] = output;
                } catch (e) {}
            }
        }
        if (known[key]) {
            if (known[key] !== text) translatedAny = true;
            result.push({timeMs: row.timeMs, text: known[key], mode: row.mode, color: row.color});
        }
    }
    return translatedAny ? result : [];
}

function dyTranslateTimeout(deadline) {
    var remaining = deadline === undefined ? 10000 : deadline - Date.now();
    if (remaining <= 0) throw new Error("Hết thời gian chuẩn bị bản dịch.");
    return Math.min(10000, remaining);
}

function dyGoogleText(text, deadline) {
    var response = fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=" + encodeURIComponent(text), {
        headers: { "User-Agent": UserAgent.chrome() }, timeout: dyTranslateTimeout(deadline)
    });
    if (!response.ok) throw new Error("Google Translate HTTP " + response.status);
    var json = response.json();
    if (!json || !Array.isArray(json[0])) throw new Error("Google trả dữ liệu dịch không hợp lệ.");
    var output = json[0].map(function (part) { return part[0] || ""; }).join("");
    if (!output.trim()) throw new Error("Google trả bản dịch rỗng.");
    return output;
}

var dyBingSaved = null;
function dyBingSession(refresh, deadline) {
    if (!refresh && dyBingSaved && Date.now() - dyBingSaved.time < 50 * 60 * 1000) return dyBingSaved;
    var response = fetch("https://www.bing.com/translator?from=auto-detect&to=vi", { headers: { "User-Agent": UserAgent.chrome() }, timeout: dyTranslateTimeout(deadline) });
    if (!response.ok) throw new Error("Bing HTTP " + response.status);
    var doc = response.html(), scripts = "";
    doc.select("script").forEach(function (el) { scripts += el.html() + "\n"; });
    var ig = scripts.match(/"ig":"([A-Z0-9]+)"/i);
    var params = scripts.match(/params_AbusePreventionHelper\s*=\s*\[([^\]]+)\]/);
    var iid = doc.select("[data-iid]").first();
    if (!ig || !params || !iid.attr("data-iid")) throw new Error("Không lấy được phiên Bing. Thử lại hoặc chọn Google.");
    var values = (params[1].match(/(?:"(?:[^"\\]|\\.)*"|[^,]+)/g) || []).map(function (part) {
        part = part.trim();
        return part.charAt(0) === '"' ? JSON.parse(part) : part;
    });
    if (!values[0] || !values[1]) throw new Error("Phiên Bing không hợp lệ.");
    dyBingSaved = { ig: ig[1], iid: String(iid.attr("data-iid")), key: String(values[0]), token: String(values[1]), time: Date.now() };
    return dyBingSaved;
}

function dyBingText(text, deadline) {
    for (var attempt = 0; attempt < 2; attempt++) {
        var session = dyBingSession(attempt > 0, deadline);
        var response = fetch("https://www.bing.com/ttranslatev3?isVertical=1&IG=" + encodeURIComponent(session.ig) + "&IID=" + encodeURIComponent(session.iid), {
            method: "POST", timeout: dyTranslateTimeout(deadline),
            headers: { "User-Agent": UserAgent.chrome(), "Referer": "https://www.bing.com/translator", "Content-Type": "application/x-www-form-urlencoded" },
            body: "fromLang=auto-detect&to=vi&text=" + encodeURIComponent(text) + "&key=" + encodeURIComponent(session.key) + "&token=" + encodeURIComponent(session.token)
        });
        if (attempt === 0 && (Number(response.status) === 401 || Number(response.status) === 403)) continue;
        if (!response.ok) throw new Error("Bing Translate HTTP " + response.status);
        var json = response.json();
        if (attempt === 0 && Number(json.statusCode) === 205) continue;
        var rows = json[0] && json[0].translations;
        if (!rows || !rows[0] || typeof rows[0].text !== "string" || !rows[0].text.trim()) throw new Error("Bing trả dữ liệu dịch không hợp lệ.");
        return rows[0].text;
    }
    throw new Error("Phiên Bing hết hạn. Thử lại hoặc chọn Google.");
}

function dyTranslateBatch(texts, provider, deadline) {
    dyTranslateTimeout(deadline);
    var translate = provider === "bing" ? dyBingText : dyGoogleText;
    if (texts.length === 1) return [translate(texts[0], deadline)];
    var source = texts.map(function (text, index) { return "[" + (index + 1) + "] " + text; }).join("\n");
    var output = translate(source, deadline), result = [], numbers = [], match;
    var expression = /\[\s*(\d+)\s*\]\s*([\s\S]*?)(?=\[\s*\d+\s*\]|$)/g;
    while ((match = expression.exec(output)) !== null) {
        numbers.push(Number(match[1]));
        result.push(match[2].trim());
    }
    var valid = result.length === texts.length;
    for (var i = 0; i < result.length; i++) if (!result[i] || numbers[i] !== i + 1) valid = false;
    if (valid) return result;
    // Smaller batches prevent a translator from merging or reordering cues.
    var middle = Math.floor(texts.length / 2);
    return dyTranslateBatch(texts.slice(0, middle), provider, deadline).concat(dyTranslateBatch(texts.slice(middle), provider, deadline));
}

function dyTranslateTexts(texts, provider, deadline) {
    if (provider === "original") return texts.slice();
    if (provider === "vp") {
        var local = {};
        return texts.map(function (text) {
            dyTranslateTimeout(deadline);
            var key = "$" + text;
            if (!Object.prototype.hasOwnProperty.call(local, key)) local[key] = dyVietPhrase(text);
            return local[key];
        });
    }
    var keys = [], pending = [], known = {}, started = Date.now();
    if (deadline === undefined) deadline = started + 90000;
    texts.forEach(function (text) {
        text = String(text);
        var key = "douyin.translate.v1." + provider + ".vi." + CryptoJS.SHA256(text).toString();
        keys.push(key);
        if (Object.prototype.hasOwnProperty.call(known, key)) return;
        var cached = cacheStorage.getItem(key);
        known[key] = cached ? String(cached) : text.trim() ? null : text;
        if (known[key] === null) pending.push({ text: text.replace(/\s+/g, " "), key: key });
    });
    var position = 0;
    while (position < pending.length) {
        if (Date.now() >= deadline) throw new Error("Đã lưu tiến độ dịch " + position + "/" + pending.length + " câu. Mở lại video để tiếp tục, hoặc chọn Gốc trong cấu hình.");
        var batch = [], length = 0;
        while (position < pending.length && batch.length < 40) {
            var row = pending[position];
            if (row.text.length > 2300) throw new Error("Một câu quá dài để dịch miễn phí.");
            if (batch.length && length + row.text.length + 10 > 2400) break;
            batch.push(row); length += row.text.length + 10; position++;
        }
        var translated = dyTranslateBatch(batch.map(function (row) { return row.text; }), provider, deadline);
        if (translated.length !== batch.length) throw new Error("Số câu dịch không khớp nguồn.");
        batch.forEach(function (row, index) {
            known[row.key] = translated[index];
            cacheStorage.setItem(row.key, translated[index]);
        });
        Log.log("Douyin · " + (provider === "bing" ? "Bing" : "Google") + ": đã dịch " + position + "/" + pending.length + " câu mới.");
        sleep(200);
    }
    return keys.map(function (key) { return known[key]; });
}

