// decrypt-helpers.js — cac helper giai ma noi dung trang nguon (Rhino ES5).
// Ghi chu:
// - Khi dung decryptAesCbc hoac decryptAesGcm, nap file crypto.js TRUOC file
//   decrypt-helpers.js o script goi (tranh loi CryptoJS chua duoc khai bao).
// - Cac ham XOR/PUA/coverScriptUrl/browserCaptureVariable chay doc lap.
// - File nay duoc nap bang co che thay the van ban cua vBook, khong tu nap
//   them file khac ben trong.

var _B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function _es5Base64ToBytes(input) {
    var s = String(input || "").replace(/[\r\n\t ]+/g, "");
    var out = [];
    var len = s.length;
    var i = 0;
    while (i < len) {
        var c1 = _B64_CHARS.indexOf(s.charAt(i++));
        var c2 = i < len ? _B64_CHARS.indexOf(s.charAt(i++)) : -1;
        var ch3 = i < len ? s.charAt(i++) : "=";
        var ch4 = i < len ? s.charAt(i++) : "=";
        var c3 = ch3 === "=" ? -1 : _B64_CHARS.indexOf(ch3);
        var c4 = ch4 === "=" ? -1 : _B64_CHARS.indexOf(ch4);
        if (c1 < 0 || c2 < 0) break;
        out.push(((c1 << 2) | (c2 >> 4)) & 255);
        if (c3 >= 0) out.push((((c2 & 15) << 4) | (c3 >> 2)) & 255);
        if (c4 >= 0) out.push((((c3 & 3) << 6) | c4) & 255);
    }
    return out;
}

function _es5Utf8BytesToString(bytes) {
    var out = "";
    var i = 0;
    var n = bytes.length;
    while (i < n) {
        var b1 = bytes[i++] & 255;
        if (b1 < 128) {
            out += String.fromCharCode(b1);
        } else if (b1 >= 192 && b1 < 224 && i < n) {
            var b2 = bytes[i++] & 63;
            out += String.fromCharCode(((b1 & 31) << 6) | b2);
        } else if (b1 >= 224 && b1 < 240 && i + 1 < n) {
            var c2 = bytes[i++] & 63;
            var c3 = bytes[i++] & 63;
            out += String.fromCharCode(((b1 & 15) << 12) | (c2 << 6) | c3);
        } else if (b1 >= 240 && i + 2 < n) {
            var d2 = bytes[i++] & 63;
            var d3 = bytes[i++] & 63;
            var d4 = bytes[i++] & 63;
            var cp = ((b1 & 7) << 18) | (d2 << 12) | (d3 << 6) | d4;
            cp -= 65536;
            out += String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
        }
    }
    return out;
}

function _es5StringToUtf8Bytes(str) {
    var s = String(str || "");
    var out = [];
    for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c < 128) {
            out.push(c);
        } else if (c < 2048) {
            out.push(192 | (c >> 6), 128 | (c & 63));
        } else if (c >= 55296 && c <= 56319 && i + 1 < s.length) {
            var lo = s.charCodeAt(++i);
            var cp = 65536 + (((c & 1023) << 10) | (lo & 1023));
            out.push(
                240 | (cp >> 18),
                128 | ((cp >> 12) & 63),
                128 | ((cp >> 6) & 63),
                128 | (cp & 63)
            );
        } else {
            out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
        }
    }
    return out;
}

function _parseWordInput(value, fmt) {
    if (!value && value !== "") return null;
    if (typeof value !== "string") return value;
    var f = String(fmt || "utf8").toLowerCase();
    if (f === "hex") return CryptoJS.enc.Hex.parse(value);
    if (f === "base64") return CryptoJS.enc.Base64.parse(value);
    if (f === "latin1") return CryptoJS.enc.Latin1.parse(value);
    return CryptoJS.enc.Utf8.parse(value);
}

function _formatWordOutput(wordArray, outFmt) {
    if (!wordArray) return "";
    var f = String(outFmt || "utf8").toLowerCase();
    if (f === "hex") return wordArray.toString(CryptoJS.enc.Hex);
    if (f === "base64") return wordArray.toString(CryptoJS.enc.Base64);
    if (f === "latin1") return wordArray.toString(CryptoJS.enc.Latin1);
    return wordArray.toString(CryptoJS.enc.Utf8);
}

function _resolvePadding(name) {
    var p = String(name || "pkcs7").toLowerCase();
    if (p === "zero" || p === "zeropadding") return CryptoJS.pad.ZeroPadding;
    if (p === "nopadding" || p === "none") return CryptoJS.pad.NoPadding;
    return CryptoJS.pad.Pkcs7;
}

// Giai ma XOR tuan hoan tren payload Base64, tra ve chuoi UTF-8.
function decryptXorBase64(base64Payload, key) {
    if (!base64Payload) return "";
    var kStr = String(key || "");
    if (!kStr) return _es5Utf8BytesToString(_es5Base64ToBytes(base64Payload));
    var rawBytes;
    if (typeof CryptoJS !== "undefined" && CryptoJS.enc && CryptoJS.enc.Base64 && CryptoJS.enc.Latin1) {
        var wa = CryptoJS.enc.Base64.parse(String(base64Payload));
        var latin1 = CryptoJS.enc.Latin1.stringify(wa);
        rawBytes = [];
        for (var j = 0; j < latin1.length; j++) {
            rawBytes.push(latin1.charCodeAt(j) & 255);
        }
    } else {
        rawBytes = _es5Base64ToBytes(base64Payload);
    }
    var keyBytes = _es5StringToUtf8Bytes(kStr);
    var keyLen = keyBytes.length;
    var out = [];
    for (var i = 0; i < rawBytes.length; i++) {
        out.push((rawBytes[i] ^ keyBytes[i % keyLen]) & 255);
    }
    return _es5Utf8BytesToString(out);
}

// Giai ma AES-CBC qua CryptoJS (can nap file crypto.js truoc).
function decryptAesCbc(cipherInput, key, iv, opts) {
    if (typeof CryptoJS === "undefined" || !CryptoJS.AES) {
        throw new Error("CryptoJS chua duoc nap — hay nap file crypto.js truoc decrypt-helpers.js");
    }
    var o = opts || {};
    var inFmt = String(o.inputFormat || "base64").toLowerCase();
    var ctWords = _parseWordInput(cipherInput, inFmt);
    var keyWords = _parseWordInput(key, o.keyFormat || "utf8");
    var ivWords = _parseWordInput(iv || "", o.ivFormat || "utf8");
    var params = CryptoJS.lib.CipherParams.create({ ciphertext: ctWords });
    var decrypted = CryptoJS.AES.decrypt(params, keyWords, {
        iv: ivWords,
        mode: CryptoJS.mode.CBC,
        padding: _resolvePadding(o.padding)
    });
    return _formatWordOutput(decrypted, o.output || "utf8");
}

// Giai ma AES-GCM dung chuan extension-api.md:
// CryptoJS.AES.decryptGcm({ ciphertext, tag }, key, { iv, aad }).
function decryptAesGcm(ciphertextInput, tagInput, key, iv, opts) {
    if (typeof CryptoJS === "undefined" || !CryptoJS.AES || typeof CryptoJS.AES.decryptGcm !== "function") {
        throw new Error("CryptoJS.AES.decryptGcm khong kha dung — hay nap file crypto.js truoc decrypt-helpers.js");
    }
    var o = opts || {};
    var inFmt = String(o.inputFormat || "base64").toLowerCase();
    var ctWords = _parseWordInput(ciphertextInput, inFmt);
    var tagWords = (tagInput !== null && tagInput !== undefined && tagInput !== "")
        ? _parseWordInput(tagInput, o.tagFormat || inFmt)
        : null;
    if (!tagWords && ctWords && ctWords.sigBytes) {
        var tagBytes = typeof o.tagBytes === "number" ? o.tagBytes : 16;
        if (tagBytes > 0 && ctWords.sigBytes >= tagBytes) {
            var fullHex = ctWords.toString(CryptoJS.enc.Hex);
            var splitAt = (ctWords.sigBytes - tagBytes) * 2;
            ctWords = CryptoJS.enc.Hex.parse(fullHex.slice(0, splitAt));
            tagWords = CryptoJS.enc.Hex.parse(fullHex.slice(splitAt));
        }
    }
    var gcmOpts = { iv: _parseWordInput(iv || "", o.ivFormat || "utf8") };
    if (o.aad !== undefined && o.aad !== null && o.aad !== "") {
        gcmOpts.aad = o.aad;
    }
    var keyArg = (typeof key === "string" && (!o.keyFormat || o.keyFormat === "utf8"))
        ? key
        : _parseWordInput(key, o.keyFormat || "utf8");
    var decrypted = CryptoJS.AES.decryptGcm(
        { ciphertext: ctWords, tag: tagWords },
        keyArg,
        gcmOpts
    );
    // Tren iOS, xac thuc tag that bai co the tra chuoi rong thay vi throw.
    if (!decrypted || (typeof decrypted === "string" && decrypted === "")) {
        return "";
    }
    return _formatWordOutput(decrypted, o.output || "utf8");
}

// Do ty le ky tu Unicode Private Use Area (0xE000..0xF8FF) de phat hien font obfuscation.
function detectPuaRatio(text) {
    var plain = String(text || "").replace(/<[^>]*>/g, "");
    var total = 0;
    var puaCount = 0;
    for (var i = 0; i < plain.length; i++) {
        var ch = plain.charCodeAt(i);
        if (ch <= 32 || ch === 160) continue;
        total++;
        if (ch >= 0xE000 && ch <= 0xF8FF) puaCount++;
    }
    var ratio = total > 0 ? puaCount / total : 0;
    return {
        total: total,
        puaCount: puaCount,
        ratio: ratio,
        isFontEncrypted: ratio > 0.05
    };
}

// Giai ma van ban bi lam lech bang ma font PUA.
// Ho tro 2 kieu: decodePuaFont(text, codeStart, charsetArrayOrString)
// hoac decodePuaFont(text, lookupMapObject).
function decodePuaFont(text, codeStart, charset) {
    var s = String(text || "");
    if (!s) return "";
    var isMap = codeStart && typeof codeStart === "object";
    var out = [];
    for (var i = 0; i < s.length; i++) {
        var ch = s.charAt(i);
        var code = s.charCodeAt(i);
        if (isMap) {
            out.push(Object.prototype.hasOwnProperty.call(codeStart, ch) ? String(codeStart[ch]) : ch);
        } else if (charset !== undefined && charset !== null) {
            var idx = code - codeStart;
            if (idx >= 0 && idx < charset.length) {
                var mapped = typeof charset === "string" ? charset.charAt(idx) : charset[idx];
                out.push(mapped !== undefined && mapped !== null ? String(mapped) : ch);
            } else {
                out.push(ch);
            }
        } else {
            out.push(ch);
        }
    }
    return out.join("");
}

// Gan fragment #script=... (va tuy chon referrerpolicy=...) vao URL anh bia.
// Luu y: script xu ly anh bia (vd cover.js) phai tra chuoi base64 tran
// (khong boc Response, khong co tien to data:).
function coverScriptUrl(imageUrl, scriptName, referrerPolicy) {
    var raw = String(imageUrl || "").replace(/^\s+|\s+$/g, "");
    if (!raw) return "";
    var hashIdx = raw.indexOf("#");
    var base = hashIdx !== -1 ? raw.slice(0, hashIdx) : raw;
    var parts = [];
    if (referrerPolicy) {
        parts.push("referrerpolicy=" + String(referrerPolicy));
    }
    var scriptFile = String(scriptName || "cover.js").replace(/^\s+|\s+$/g, "");
    if (scriptFile) {
        parts.push("script=" + scriptFile);
    }
    return parts.length > 0 ? base + "#" + parts.join("&") : base;
}

// Mo trinh duyet ngam, cho URL/DOM va rut gia tri tu trang qua _callNativeFunction putVariable.
function browserCaptureVariable(url, opts) {
    var o = opts || {};
    var varName = String(o.varName || "captured");
    var jsExpr = String(o.jsExpr || "document.title");
    var timeoutMs = typeof o.timeoutMs === "number" ? o.timeoutMs : 15000;
    var waitMs = typeof o.waitMs === "number" ? o.waitMs : 10000;
    var jsTimeoutMs = typeof o.jsTimeoutMs === "number" ? o.jsTimeoutMs : 5000;
    var browser = Engine.newBrowser();
    try {
        if (o.userAgent) browser.setUserAgent(String(o.userAgent));
        if (Array.isArray(o.blockPatterns) && o.blockPatterns.length > 0) {
            browser.block(o.blockPatterns);
        }
        var doc = null;
        if (Array.isArray(o.waitPatterns) && o.waitPatterns.length > 0) {
            browser.launchAsync(String(url));
            browser.waitUrl(o.waitPatterns, waitMs);
            doc = browser.html(typeof o.htmlWaitMs === "number" ? o.htmlWaitMs : 1500);
        } else if (typeof o.waitPatterns === "string" && o.waitPatterns) {
            browser.launchAsync(String(url));
            browser.waitUrl(o.waitPatterns, waitMs);
            doc = browser.html(typeof o.htmlWaitMs === "number" ? o.htmlWaitMs : 1500);
        } else {
            doc = browser.launch(String(url), timeoutMs);
        }
        var snippet = "_callNativeFunction(JSON.stringify(['putVariable', " +
            JSON.stringify(varName) + ", String(" + jsExpr + ")])); ''";
        browser.callJs(snippet, jsTimeoutMs);
        var val = browser.getVariable(varName);
        var urls = [];
        try { urls = browser.urls() || []; } catch (eUrls) { urls = []; }
        return {
            ok: val !== undefined && val !== null && val !== "",
            value: val,
            urls: urls,
            doc: doc
        };
    } finally {
        try { browser.close(); } catch (eClose) { }
    }
}
