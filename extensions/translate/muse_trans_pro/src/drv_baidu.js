// Allin1_Trans: Baidu Fanyi fallback for non-zh->vi metadata (no foreign localCookie sent).
// Single global symbol: DrvBaidu. Strict ES5.
var DrvBaidu = (function () {
    var TRANSLATE_URL = "https://fanyi.baidu.com/ait/text/translate";
    var HOME_URL = "https://fanyi.baidu.com/";
    var TOKEN_KEY = "a1_baidu_acs_token";
    var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    var LANG_MAP = {
        "zh": "zh", "zh-CN": "zh", "zh-TW": "cht", "en": "en", "vi": "vie", "ja": "jp", "ko": "kor",
        "fr": "fra", "es": "spa", "th": "th", "ar": "ara", "ru": "ru", "pt": "pt", "de": "de", "it": "it",
        "el": "el", "nl": "nl", "pl": "pl", "bg": "bul", "et": "est", "da": "dan", "fi": "fin", "cs": "cs",
        "ro": "rom", "sl": "slo", "sv": "swe", "hu": "hu", "hi": "hi", "bn": "ben", "pa": "pan",
        "jv": "jav", "te": "tel", "tr": "tr", "fa": "per", "ms": "may", "sw": "swa", "fil": "fil",
        "tl": "fil", "id": "id", "af": "afr", "sq": "alb", "hy": "arm", "az": "aze", "eu": "baq",
        "be": "bel", "bs": "bos", "hr": "hrv", "gl": "glg", "ka": "geo", "gu": "guj", "he": "heb",
        "is": "ice", "ga": "gle", "kn": "kan", "kk": "kaz", "lv": "lav", "lt": "lit", "mk": "mac",
        "ml": "mal", "mr": "mar", "mn": "mon", "ne": "nep", "no": "nor", "sr": "srp", "sk": "sk",
        "ta": "tam", "uk": "ukr", "ur": "urd", "uz": "uzb", "cy": "wel"
    };

    function langCode(l) {
        var v = String(l || "");
        return LANG_MAP[v] || v;
    }

    function unwrapBridge(v) {
        var raw = String(v || "");
        var m = raw.match(/<body>([\s\S]*?)<\/body>/);
        return (m ? m[1] : raw).trim();
    }

    function waitForToken(browser, timeout) {
        for (var w = 0; w < timeout; w += 500) {
            try { sleep(500); } catch (e) {}
            var tk = unwrapBridge(browser.callJs("(window.__vbookAcs&&window.__vbookAcs.length)?window.__vbookAcs[window.__vbookAcs.length-1]:''", 8000));
            if (tk) return tk;
        }
        return "";
    }

    function getAcsToken(force) {
        if (!force) {
            var cached = CoreEnv.privGet(TOKEN_KEY);
            if (cached) return cached;
        }
        if (typeof Engine === "undefined" || !Engine || typeof Engine.newBrowser !== "function") return "";
        var browser = Engine.newBrowser();
        var token = "";
        try {
            browser.launch(HOME_URL, 15000);
            browser.callJs("(function(){window.__vbookAcs=[];var o=XMLHttpRequest.prototype.setRequestHeader;" +
                "XMLHttpRequest.prototype.setRequestHeader=function(k,v){try{if(/acs/i.test(k))window.__vbookAcs.push(v);}catch(e){}return o.apply(this,arguments);};" +
                "var f=window.fetch;window.fetch=function(u,opt){try{if(opt&&opt.headers){var h=opt.headers;if(h.forEach){h.forEach(function(v,k){if(/acs/i.test(k))window.__vbookAcs.push(v);});}" +
                "else{for(var k in h){if(/acs/i.test(k))window.__vbookAcs.push(h[k]);}}}}catch(e){}return f.apply(this,arguments);};return 1;})()", 8000);
            browser.callJs("(function(){var i=document.querySelector('[data-slate-editor=true]')||document.querySelector('[contenteditable=true]');" +
                "if(!i||typeof DataTransfer==='undefined'||typeof ClipboardEvent==='undefined')return 0;" +
                "i.focus();var d=new DataTransfer();d.setData('text/plain','\\u4f60\\u597d');" +
                "i.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}));return 1;})()", 8000);
            token = waitForToken(browser, 6000);
        } catch (e) {
            token = "";
        }
        try { browser.close(); } catch (e2) {}
        if (token) CoreEnv.privSet(TOKEN_KEY, token);
        return token;
    }

    function detect(text) {
        try {
            var res = fetch("https://fanyi.baidu.com/langdetect", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query: String(text || "").substring(0, 200) }),
                timeout: 15000
            });
            if (!res || !res.ok) return "";
            var d = res.json();
            return d && d.lan ? String(d.lan) : "";
        } catch (e) {
            return "";
        }
    }

    function req(text, from, to, retry) {
        if (retry > 1) return { text: "", error: "Baidu không thể dịch." };
        var token = getAcsToken(retry > 0);
        if (!token) return { text: "", error: "Không lấy được Baidu Acs-Token." };
        var res = null;
        try {
            res = fetch(TRANSLATE_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "text/event-stream",
                    "Acs-Token": token,
                    "Referer": HOME_URL,
                    "Origin": "https://fanyi.baidu.com",
                    "User-Agent": UA
                },
                body: JSON.stringify({
                    needNewlineCombine: false,
                    disableCache: false,
                    isAi: false,
                    sseStartTime: Date.now() - 1,
                    query: text,
                    from: from,
                    to: to,
                    corpusIds: [],
                    needPhonetic: true,
                    domain: "common"
                }),
                timeout: 30000
            });
        } catch (e) { res = null; }
        if (!res || !res.ok) {
            CoreEnv.privRemove(TOKEN_KEY);
            return req(text, from, to, retry + 1);
        }
        var lines = String(res.text() || "").split("\n");
        var out = "";
        for (var i = 0; i < lines.length; i++) {
            var ln = lines[i];
            if (ln.indexOf("data") !== 0) continue;
            var p = ln.indexOf("{");
            if (p < 0) continue;
            var ev = CoreEnv.safeJsonParse(ln.substring(p));
            if (ev && ev.data && ev.data.event === "Translating" && Array.isArray(ev.data.list)) {
                for (var j = 0; j < ev.data.list.length; j++) {
                    out += String(ev.data.list[j].dst || "") + "\n";
                }
            }
        }
        out = out.trim();
        return out ? { text: out, error: "" } : { text: "", error: "Baidu trả về rỗng." };
    }

    function translate(text, from, to) {
        var f = (from && from !== "auto") ? langCode(from) : (detect(text) || "auto");
        var t = langCode(to);
        if (!t) return { text: "", error: "Ngôn ngữ đích không hỗ trợ." };
        return req(text, f, t, 0);
    }

    return { translate: translate };
})();
