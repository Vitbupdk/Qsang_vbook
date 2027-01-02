// Allin1_Trans: Meta AI dual-transport driver (GraphQL fetch stream + WebView fallback).
// Single global symbol: DrvMeta. Strict ES5.
var DrvMeta = (function () {
    var ORIGIN = "https://www.meta.ai";
    var GRAPHQL_URL = ORIGIN + "/api/graphql/";
    var DEFAULT_DOC_ID = "7783822248314888";
    var SESSION_KEY = "a1_meta_session_v1";
    var SESSION_TTL = 30 * 60 * 1000;
    var POLL_MS = 250;
    var TIMEOUT = 180000;
    var CHAT_PREFIX = "a1_chat_meta_";

    var META_WEB_CLIENT = [
        "(function(){",
        "  if (window.__metaAi) return;",
        "  var st = { done: false, error: '', text: '', convId: '' };",
        "  function findTokens() {",
        "    var lsd = '', dtsg = '', rev = '1015000000';",
        "    try { if (typeof require === 'function') { var L = require('LSD'); if (L && L.token) lsd = L.token; } } catch (e) {}",
        "    try { if (typeof require === 'function') { var D = require('DTSGInitialData'); if (D && D.token) dtsg = D.token; } } catch (e) {}",
        "    var html = document.documentElement ? document.documentElement.innerHTML : '';",
        "    if (!lsd) { var m1 = /\"LSD\"\\s*,\\s*\\[\\]\\s*,\\s*\\{\\s*\"token\"\\s*:\\s*\"([^\"]+)\"/.exec(html); if (m1) lsd = m1[1]; }",
        "    if (!dtsg) { var m2 = /\"DTSGInitialData\"\\s*,\\s*\\[\\]\\s*,\\s*\\{\\s*\"token\"\\s*:\\s*\"([^\"]+)\"/.exec(html); if (m2) dtsg = m2[1]; }",
        "    var m3 = /\"client_revision\"\\s*:\\s*(\\d+)/.exec(html); if (m3) rev = m3[1];",
        "    return { lsd: lsd, fb_dtsg: dtsg, rev: rev };",
        "  }",
        "  window.__metaAi = {",
        "    send: function(prompt, convId, docId) {",
        "      st = { done: false, error: '', text: '', convId: convId || '' };",
        "      var tk = findTokens();",
        "      if (!tk.lsd) { st.error = 'meta_no_lsd'; st.done = true; return; }",
        "      var vars = {",
        "        message: { sensitive_string_value: String(prompt || '') },",
        "        externalConversationId: st.convId,",
        "        offlineThreadingId: String(Date.now()) + String(Math.floor(Math.random() * 100000)),",
        "        suggestedPromptIndex: null, flashVideoRecapInput: { images: [] },",
        "        flashPreviewInput: null, promptPrefix: null,",
        "        entrypoint: 'ABRA__CHAT__TEXT', icebreaker_type: 'TEXT'",
        "      };",
        "      var body = 'lsd=' + encodeURIComponent(tk.lsd) + '&__rev=' + encodeURIComponent(tk.rev) +",
        "        '&fb_api_caller_class=RelayModern&fb_api_req_friendly_name=useAbraSendMessageMutation' +",
        "        '&doc_id=' + encodeURIComponent(docId) + '&variables=' + encodeURIComponent(JSON.stringify(vars));",
        "      if (tk.fb_dtsg) body += '&fb_dtsg=' + encodeURIComponent(tk.fb_dtsg);",
        "      fetch('/api/graphql/', {",
        "        method: 'POST', credentials: 'include',",
        "        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'x-fb-lsd': tk.lsd, 'x-asbd-id': '129477', 'x-fb-friendly-name': 'useAbraSendMessageMutation' },",
        "        body: body",
        "      }).then(function(r) {",
        "        if (!r.ok) throw new Error('meta_http_' + r.status);",
        "        return r.text();",
        "      }).then(function(txt) {",
        "        var lines = String(txt || '').split(/\\r?\\n/);",
        "        for (var i = 0; i < lines.length; i++) {",
        "          var l = lines[i].trim();",
        "          if (l.indexOf('for (;;);') === 0) l = l.substring(9).trim();",
        "          if (!l || l.charAt(0) !== '{') continue;",
        "          try {",
        "            var o = JSON.parse(l);",
        "            var n = o.data && (o.data.node || o.data.xfb_abra_send_message);",
        "            if (n && n.external_conversation_id) st.convId = String(n.external_conversation_id);",
        "            if (n && n.bot_response_message && n.bot_response_message.snippet) st.text = n.bot_response_message.snippet;",
        "            if (o.errors && o.errors.length && !st.text) st.error = String(o.errors[0].message || 'meta_graphql_error');",
        "          } catch (e2) {}",
        "        }",
        "        st.done = true;",
        "      }).catch(function(err) {",
        "        st.error = String(err && err.message ? err.message : err);",
        "        st.done = true;",
        "      });",
        "    },",
        "    poll: function() { return encodeURIComponent(JSON.stringify(st)); }",
        "  };",
        "})();"
    ].join("\n");

    function isKeepChat() {
        return CoreCfg.cfgBool("meta_keep_chat", true);
    }

    function rndHex(len) {
        var c = "0123456789abcdef";
        var s = "";
        for (var i = 0; i < len; i++) s += c.charAt(Math.floor(Math.random() * 16));
        return s;
    }

    function uuid() {
        return rndHex(8) + "-" + rndHex(4) + "-4" + rndHex(3) + "-a" + rndHex(3) + "-" + rndHex(12);
    }

    function extractSession(html) {
        var t = String(html || "");
        var mLsd = /"LSD"\s*,\s*\[\]\s*,\s*\{\s*"token"\s*:\s*"([^"]+)"/.exec(t) || /name="lsd"\s+value="([^"]+)"/i.exec(t) || /"lsd"\s*:\s*"([^"]+)"/.exec(t);
        var mDtsg = /"DTSGInitialData"\s*,\s*\[\]\s*,\s*\{\s*"token"\s*:\s*"([^"]+)"/.exec(t) || /"fb_dtsg"\s*:\s*"([^"]+)"/.exec(t);
        var mRev = /"client_revision"\s*:\s*(\d+)/.exec(t) || /"__rev"\s*:\s*(\d+)/.exec(t);
        var mDoc = /"useAbraSendMessageMutation"[^}]{0,240}?"id"\s*:\s*"(\d{10,20})"/.exec(t);
        return {
            lsd: mLsd ? mLsd[1] : "",
            fb_dtsg: mDtsg ? mDtsg[1] : "",
            rev: mRev ? mRev[1] : "1015000000",
            doc_id: mDoc ? mDoc[1] : "",
            savedAt: Date.now()
        };
    }

    function buildHeaders(session, isPost) {
        var h = { "Origin": ORIGIN, "Referer": ORIGIN + "/", "Accept": "*/*" };
        if (isPost) {
            h["Content-Type"] = "application/x-www-form-urlencoded";
            h["x-fb-lsd"] = session.lsd || "";
            h["x-asbd-id"] = "129477";
            h["x-fb-friendly-name"] = "useAbraSendMessageMutation";
        }
        return h;
    }

    function loadSession(force, docIdOverride) {
        if (!force) {
            var cached = CoreEnv.safeJsonParse(CoreEnv.privGet(SESSION_KEY));
            if (cached && cached.lsd && (Date.now() - Number(cached.savedAt || 0) < SESSION_TTL)) {
                cached.doc_id = docIdOverride || cached.doc_id || DEFAULT_DOC_ID;
                return cached;
            }
        }
        var res = fetch(ORIGIN + "/", { method: "GET", timeout: 20000, headers: buildHeaders({}, false) });
        if (!res || !res.ok) throw new Error("meta_http_" + (res ? res.status : 0));
        var s = extractSession(res.text());
        s.doc_id = docIdOverride || s.doc_id || DEFAULT_DOC_ID;
        if (!s.lsd) throw new Error("meta_no_lsd");
        CoreEnv.privSet(SESSION_KEY, JSON.stringify(s));
        return s;
    }

    function parseChunk(rawLine, st) {
        var ln = String(rawLine || "").trim();
        if (!ln) return;
        if (ln.indexOf("for (;;);") === 0) ln = ln.substring(9).trim();
        if (ln.indexOf("data:") === 0) ln = ln.substring(5).trim();
        if (!ln || ln === "[DONE]" || ln.charAt(0) !== "{") return;
        var o = CoreEnv.safeJsonParse(ln);
        if (!o) return;
        if (o.errors && o.errors.length) {
            var em = o.errors[0] && (o.errors[0].message || o.errors[0].summary);
            if (em) st.error = String(em);
        }
        var n = o.data && (o.data.node || o.data.xfb_abra_send_message);
        if (!n) return;
        if (n.external_conversation_id) st.convId = String(n.external_conversation_id);
        var bot = n.bot_response_message;
        if (!bot) return;
        if (typeof bot.snippet === "string" && bot.snippet) st.text = bot.snippet;
        else if (bot.composed_text && Array.isArray(bot.composed_text.content)) {
            var pieces = [];
            for (var i = 0; i < bot.composed_text.content.length; i++) {
                if (bot.composed_text.content[i] && typeof bot.composed_text.content[i].text === "string") {
                    pieces.push(bot.composed_text.content[i].text);
                }
            }
            if (pieces.length) st.text = pieces.join("\n");
        }
        if (bot.streaming_state === "OVER" || bot.streaming_state === "FINISHED") st.done = true;
    }

    function sendFetch(promptText, convId, timeoutMs, docIdOverride, tickFn) {
        for (var attempt = 0; attempt < 2; attempt++) {
            var s = loadSession(attempt > 0, docIdOverride);
            var cid = convId || uuid();
            var vars = {
                message: { sensitive_string_value: String(promptText || "") },
                externalConversationId: cid,
                offlineThreadingId: String(Date.now()) + String(Math.floor(Math.random() * 100000)),
                suggestedPromptIndex: null,
                flashVideoRecapInput: { images: [] },
                flashPreviewInput: null,
                promptPrefix: null,
                entrypoint: "ABRA__CHAT__TEXT",
                icebreaker_type: "TEXT",
                __relay_internal__pv__AbraDebugDevOnlyrelayprovider: false,
                __relay_internal__pv__WebPixelRatiorelayprovider: 1
            };
            var pairs = [
                "lsd=" + encodeURIComponent(s.lsd || ""),
                "__rev=" + encodeURIComponent(s.rev || "1015000000"),
                "fb_api_caller_class=RelayModern",
                "fb_api_req_friendly_name=useAbraSendMessageMutation",
                "doc_id=" + encodeURIComponent(s.doc_id || DEFAULT_DOC_ID),
                "variables=" + encodeURIComponent(JSON.stringify(vars))
            ];
            if (s.fb_dtsg) pairs.push("fb_dtsg=" + encodeURIComponent(s.fb_dtsg));
            var res = fetch(GRAPHQL_URL, {
                method: "POST",
                timeout: Math.max(timeoutMs || 60000, 30000),
                headers: buildHeaders(s, true),
                body: pairs.join("&")
            });
            if (attempt === 0 && res && (res.status === 401 || res.status === 403)) {
                CoreEnv.privRemove(SESSION_KEY);
                continue;
            }
            if (!res || !res.ok) throw new Error("meta_http_" + (res ? res.status : 0));
            var st = { text: "", convId: cid, done: false, error: "" };
            var usedStream = false;
            if (typeof res.readLine === "function") {
                try {
                    while (true) {
                        if (tickFn) tickFn();
                        var ln = res.readLine();
                        if (ln === null) break;
                        usedStream = true;
                        parseChunk(ln, st);
                        if (st.done) break;
                    }
                } catch (eR) {
                    if (!usedStream) throw eR;
                }
            }
            if (!usedStream) {
                var all = String(res.text() || "").split(/\r?\n/);
                for (var i = 0; i < all.length; i++) parseChunk(all[i], st);
            }
            if (st.text) return { text: st.text, conversationId: st.convId };
            if (attempt === 0 && /token|lsd|dtsg|auth|login/i.test(st.error)) {
                CoreEnv.privRemove(SESSION_KEY);
                continue;
            }
            throw new Error(st.error || "meta_empty_response");
        }
        throw new Error("meta_empty_response");
    }

    function sendWebView(promptText, convId, timeoutMs, docIdOverride, tickFn) {
        var browser = Engine.newBrowser();
        try {
            try { browser.block([".*\\.(png|jpe?g|gif|webp|svg|woff2?|mp4)(\\?.*)?$"]); } catch (eB) {}
            browser.launch(ORIGIN + "/", 25000);
            browser.callJs(META_WEB_CLIENT + "\n'ok'", 15000);
            var cid = convId || uuid();
            var docId = docIdOverride || DEFAULT_DOC_ID;
            browser.callJs("window.__metaAi.send(" + JSON.stringify(String(promptText || "")) + "," +
                JSON.stringify(cid) + "," + JSON.stringify(docId) + "); 'ok'", 10000);
            var started = Date.now();
            var limit = Math.max(timeoutMs || 60000, 30000);
            while (Date.now() - started < limit) {
                try { sleep(POLL_MS); } catch (e) {}
                if (tickFn) tickFn();
                var raw = browser.callJs("window.__metaAi.poll()", 10000);
                raw = String(raw ? raw.text() : "").replace(/"/g, "");
                if (!raw) continue;
                var st = JSON.parse(decodeURIComponent(raw));
                if (st.done) {
                    if (st.text) return { text: st.text, conversationId: st.convId || cid };
                    throw new Error(st.error || "meta_empty_response");
                }
            }
            throw new Error("timeout");
        } finally {
            try { browser.close(); } catch (eC) {}
        }
    }

    function classify(err) {
        var msg = String(err && err.message ? err.message : err);
        if (msg === "meta_no_lsd" || msg === "meta_http_401" || msg === "meta_http_403") {
            return { kind: "auth", message: "Chưa có phiên Meta AI hợp lệ (" + msg + "). Đăng nhập https://www.meta.ai trong trình duyệt vBook (hoặc xóa ô meta_cookie cũ)." };
        }
        if (msg === "meta_http_429") {
            return { kind: "quota", message: "Meta AI giới hạn lượt (429)." };
        }
        if (msg === "timeout" || msg === "meta_http_0" || msg === "meta_http_504") {
            return { kind: "transport", message: "Meta AI lỗi kết nối/timeout: " + msg };
        }
        return { kind: "server", message: "Meta AI: " + msg };
    }

    function request(body, timeout, chatKey, isWhole) {
        var kept = !!chatKey;
        var lock = kept ? CoreEnv.lockAcquire("meta", chatKey, Math.min(timeout || TIMEOUT, 180000)) : null;
        if (kept && !lock) {
            return { text: "", kind: "quota", error: "Meta AI đang bận dịch phần khác của truyện, thử lại sau." };
        }
        var ck = String(CoreCfg.cfg("meta_cookie", "")).trim();
        if (ck) CoreEnv.injectCookieOnce("meta", ORIGIN + "/", ck);

        var mode = String(CoreCfg.cfg("meta_transport", "auto") || "auto").toLowerCase();
        var docId = String(CoreCfg.cfg("meta_doc_id", "")).trim();
        var convId = kept ? CoreEnv.privGet(CHAT_PREFIX + chatKey) : "";
        var tickFn = lock ? function () { lock.renew(); } : null;

        try {
            var res = null;
            if (mode === "webview") {
                res = sendWebView(body, convId, timeout, docId, tickFn);
            } else if (mode === "fetch") {
                res = sendFetch(body, convId, timeout, docId, tickFn);
            } else {
                try {
                    res = sendFetch(body, convId, timeout, docId, tickFn);
                } catch (eF) {
                    var cf = classify(eF);
                    if (cf.kind === "auth" || cf.kind === "quota") throw eF;
                    res = sendWebView(body, convId, timeout, docId, tickFn);
                }
            }
            if (kept && res && res.conversationId) CoreEnv.privSet(CHAT_PREFIX + chatKey, res.conversationId);
            var out = String((res && res.text) || "").trim().replace(/^<(input|result|output)>\s*|\s*<\/(input|result|output)>$/g, "");
            return { text: out, kind: "", error: "" };
        } catch (e) {
            var c = classify(e);
            return { text: "", kind: c.kind, error: c.message };
        } finally {
            if (lock) lock.release();
        }
    }

    function resetChat(bookId, to) {
        CoreEnv.privRemove(CHAT_PREFIX + String(bookId || "global") + "_" + String(to || "vi"));
    }

    return {
        id: "meta",
        name: "Meta AI",
        timeout: TIMEOUT,
        isKeepChat: isKeepChat,
        request: request,
        resetChat: resetChat
    };
})();
