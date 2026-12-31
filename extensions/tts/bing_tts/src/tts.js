// Bing Translator Neural TTS (khong can API key, toi da 200 ky tu/luot).
// Ref: Darkrai9x/vbook-extensions (bing-tts v3), chuan hoa ES5 + guard parse cache.
var TOKEN_KEY = "bing_tts_token";

function execute(text, voice) {
    var content = String(text || "");
    if (!content.replace(/^\s+|\s+$/g, "")) {
        return Response.error("Không có nội dung cần đọc.");
    }
    var parts = String(voice || "vi-VN-HoaiMyNeural;Female").split(";");
    var name = parts[0] || "vi-VN-HoaiMyNeural";
    var gender = parts[1] || "Female";
    var lang = name.split("-").slice(0, 2).join("-");

    var token = getToken(false);
    if (!token) return Response.error("Bing TTS: không lấy được token.");

    var response = speak(content, lang, name, gender, token);
    if (response.status === 401 || response.status === 403) {
        token = getToken(true);
        if (!token) return Response.error("Bing TTS: không làm mới được token.");
        response = speak(content, lang, name, gender, token);
    }
    if (!response.ok) return Response.error("Bing TTS lỗi HTTP " + response.status + ".");
    return Response.success(response.base64());
}

function speak(text, lang, name, gender, token) {
    return fetch("https://www.bing.com/tfettts?isVertical=1&&IG=" + token.IG + "&IID=" + token.IID, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: {
            ssml: "<speak version='1.0' xml:lang='" + lang + "'><voice xml:lang='" + lang + "' xml:gender='" + gender +
                "' name='" + name + "'><prosody rate='-20.00%'>" + escapeXml(text) + "</prosody></voice></speak>",
            token: token.token,
            key: token.key
        }
    });
}

function getToken(refresh) {
    if (!refresh) {
        try {
            var cached = cacheStorage.getItem(TOKEN_KEY);
            if (cached) {
                var tCached = JSON.parse(cached);
                if (tCached && tCached.token && tCached.expires > Date.now()) return tCached;
            }
        } catch (eCache) { }
    }
    var response = fetch("https://www.bing.com/translator");
    if (!response || !response.ok) return null;
    var html = response.text();
    var params = /var params_AbusePreventionHelper\s?=\s?(\[.*?]);/.exec(html);
    var ig = /IG:"([A-Z0-9]+)"/.exec(html);
    var iid = /data-iid="(translator\.\d+)"/.exec(html);
    if (!params || !ig || !iid) return null;
    var p;
    try {
        p = JSON.parse(params[1]);
    } catch (eParse) {
        return null;
    }
    var t = {
        IG: ig[1],
        IID: iid[1],
        key: String(p[0]),
        token: p[1],
        expires: Date.now() + (Number(p[2]) || 3600000) - 60000
    };
    try {
        cacheStorage.setItem(TOKEN_KEY, JSON.stringify(t));
    } catch (eSave) { }
    return t;
}

function escapeXml(text) {
    var map = { "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", "\"": "&quot;" };
    return String(text || "").replace(/[<>&'"]/g, function (c) {
        return map[c] || c;
    });
}
