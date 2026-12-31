// Meta AI web transport (strict Rhino ES5).
// Ho tro 2 che do:
// 1) fetch() truc tiep toi https://www.meta.ai/api/graphql/ bang cookie trinh duyet + LSD/DTSG token.
// 2) WebView fallback (Engine.newBrowser + window.fetch + encodeURIComponent poll) khi fetch bi chan.

var META_ORIGIN = "https://www.meta.ai";
var META_GRAPHQL_URL = META_ORIGIN + "/api/graphql/";
var META_DEFAULT_DOC_ID = "7783822248314888";
var META_SESSION_KEY = "meta_ai_session_v1";
var META_SESSION_TTL = 30 * 60 * 1000;
var META_POLL_MS = 250;
var metaTick = null;

function metaRandomHex(len) {
    var chars = "0123456789abcdef";
    var out = "";
    for (var i = 0; i < len; i++) {
        out += chars.charAt(Math.floor(Math.random() * 16));
    }
    return out;
}

function metaUuid() {
    return metaRandomHex(8) + "-" + metaRandomHex(4) + "-4" + metaRandomHex(3) +
        "-a" + metaRandomHex(3) + "-" + metaRandomHex(12);
}

function metaSafeGet(key) {
    try { return String(localStorage.getItem(key) || ""); } catch (e) { return ""; }
}

function metaSafeSet(key, val) {
    try { localStorage.setItem(key, String(val), true); } catch (e) {}
}

function metaSafeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) {}
}

function metaExtractSessionFromHtml(html) {
    var text = String(html || "");
    var lsd = "";
    var dtsg = "";
    var rev = "";
    var docId = "";

    var mLsd = /"LSD"\s*,\s*\[\]\s*,\s*\{\s*"token"\s*:\s*"([^"]+)"/.exec(text) ||
        /name="lsd"\s+value="([^"]+)"/i.exec(text) ||
        /"lsd"\s*:\s*"([^"]+)"/.exec(text);
    if (mLsd) lsd = mLsd[1];

    var mDtsg = /"DTSGInitialData"\s*,\s*\[\]\s*,\s*\{\s*"token"\s*:\s*"([^"]+)"/.exec(text) ||
        /"fb_dtsg"\s*:\s*"([^"]+)"/.exec(text);
    if (mDtsg) dtsg = mDtsg[1];

    var mRev = /"client_revision"\s*:\s*(\d+)/.exec(text) || /"__rev"\s*:\s*(\d+)/.exec(text);
    if (mRev) rev = mRev[1];

    var mDoc = /"useAbraSendMessageMutation"[^}]{0,240}?"id"\s*:\s*"(\d{10,20})"/.exec(text) ||
        /"AbraSendMessageMutation"[^}]{0,240}?"id"\s*:\s*"(\d{10,20})"/.exec(text);
    if (mDoc) docId = mDoc[1];

    return {
        lsd: lsd,
        fb_dtsg: dtsg,
        rev: rev || "1015000000",
        doc_id: docId,
        savedAt: Date.now()
    };
}

function metaBuildHeaders(session, cookieOverride, isPost) {
    var headers = {
        "Origin": META_ORIGIN,
        "Referer": META_ORIGIN + "/",
        "Accept": "*/*"
    };
    if (isPost) {
        headers["Content-Type"] = "application/x-www-form-urlencoded";
        headers["x-fb-lsd"] = session.lsd || "";
        headers["x-asbd-id"] = "129477";
        headers["x-fb-friendly-name"] = "useAbraSendMessageMutation";
    }
    if (cookieOverride) {
        headers["Cookie"] = String(cookieOverride).trim();
    }
    return headers;
}

function metaLoadSession(forceRefresh, cookieOverride, docIdOverride) {
    if (!forceRefresh) {
        var cachedRaw = metaSafeGet(META_SESSION_KEY);
        if (cachedRaw) {
            try {
                var cached = JSON.parse(cachedRaw);
                if (cached && cached.lsd && (Date.now() - Number(cached.savedAt || 0) < META_SESSION_TTL)) {
                    if (docIdOverride) cached.doc_id = docIdOverride;
                    if (!cached.doc_id) cached.doc_id = META_DEFAULT_DOC_ID;
                    return cached;
                }
            } catch (eCache) {}
        }
    }

    var res = fetch(META_ORIGIN + "/", {
        method: "GET",
        timeout: 20000,
        headers: metaBuildHeaders({}, cookieOverride, false)
    });
    if (!res || !res.ok) {
        throw new Error("meta_http_" + (res ? res.status : 0));
    }
    var session = metaExtractSessionFromHtml(res.text());
    if (docIdOverride) session.doc_id = docIdOverride;
    if (!session.doc_id) session.doc_id = META_DEFAULT_DOC_ID;
    if (!session.lsd) {
        throw new Error("meta_no_lsd");
    }
    metaSafeSet(META_SESSION_KEY, JSON.stringify(session));
    return session;
}

function metaBuildGraphqlBody(session, promptText, conversationId) {
    var variables = {
        message: { sensitive_string_value: String(promptText || "") },
        externalConversationId: conversationId || metaUuid(),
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
        "lsd=" + encodeURIComponent(session.lsd || ""),
        "__rev=" + encodeURIComponent(session.rev || "1015000000"),
        "fb_api_caller_class=RelayModern",
        "fb_api_req_friendly_name=useAbraSendMessageMutation",
        "doc_id=" + encodeURIComponent(session.doc_id || META_DEFAULT_DOC_ID),
        "variables=" + encodeURIComponent(JSON.stringify(variables))
    ];
    if (session.fb_dtsg) {
        pairs.push("fb_dtsg=" + encodeURIComponent(session.fb_dtsg));
    }
    return {
        body: pairs.join("&"),
        conversationId: variables.externalConversationId
    };
}

function metaParseStreamChunk(rawLine, state) {
    var line = String(rawLine || "").trim();
    if (!line) return;
    if (line.indexOf("for (;;);") === 0) line = line.substring(9).trim();
    if (line.indexOf("data:") === 0) line = line.substring(5).trim();
    if (!line || line === "[DONE]" || line.charAt(0) !== "{") return;

    var obj;
    try {
        obj = JSON.parse(line);
    } catch (eJson) {
        return;
    }
    if (obj.errors && obj.errors.length) {
        var errMsg = obj.errors[0] && (obj.errors[0].message || obj.errors[0].summary);
        if (errMsg) state.error = String(errMsg);
    }
    var node = obj.data && obj.data.node;
    if (!node && obj.data && obj.data.xfb_abra_send_message) {
        node = obj.data.xfb_abra_send_message;
    }
    if (!node) return;
    if (node.external_conversation_id) {
        state.conversationId = String(node.external_conversation_id);
    }
    var bot = node.bot_response_message;
    if (!bot) return;
    if (typeof bot.snippet === "string" && bot.snippet) {
        state.text = bot.snippet;
    } else if (bot.composed_text && Array.isArray(bot.composed_text.content)) {
        var pieces = [];
        for (var i = 0; i < bot.composed_text.content.length; i++) {
            var part = bot.composed_text.content[i];
            if (part && typeof part.text === "string") pieces.push(part.text);
        }
        if (pieces.length) state.text = pieces.join("\n");
    }
    if (bot.streaming_state === "OVER" || bot.streaming_state === "FINISHED") {
        state.done = true;
    }
}

function metaSendViaFetch(promptText, conversationId, timeoutMs, cookieOverride, docIdOverride) {
    for (var attempt = 0; attempt < 2; attempt++) {
        var session = metaLoadSession(attempt > 0, cookieOverride, docIdOverride);
        var built = metaBuildGraphqlBody(session, promptText, conversationId);
        var res = fetch(META_GRAPHQL_URL, {
            method: "POST",
            timeout: Math.max(timeoutMs || 60000, 60000),
            headers: metaBuildHeaders(session, cookieOverride, true),
            body: built.body
        });
        if (attempt === 0 && res && (res.status === 401 || res.status === 403)) {
            metaSafeRemove(META_SESSION_KEY);
            continue;
        }
        if (!res || !res.ok) {
            throw new Error("meta_http_" + (res ? res.status : 0));
        }
        var state = { text: "", conversationId: built.conversationId, done: false, error: "" };
        var usedStream = false;
        if (typeof res.readLine === "function") {
            try {
                while (true) {
                    if (metaTick) metaTick();
                    var line = res.readLine();
                    if (line === null) break;
                    usedStream = true;
                    metaParseStreamChunk(line, state);
                    if (state.done) break;
                }
            } catch (eRead) {
                if (!usedStream) throw eRead;
            }
        }
        if (!usedStream) {
            var lines = String(res.text() || "").split(/\r?\n/);
            for (var i = 0; i < lines.length; i++) {
                metaParseStreamChunk(lines[i], state);
            }
        }
        if (state.text) {
            return { text: state.text, conversationId: state.conversationId };
        }
        if (attempt === 0 && /token|lsd|dtsg|auth|login/i.test(state.error)) {
            metaSafeRemove(META_SESSION_KEY);
            continue;
        }
        throw new Error(state.error || "meta_empty_response");
    }
    throw new Error("meta_empty_response");
}

// Mini-client injected into https://www.meta.ai/ WebView when direct fetch() is blocked.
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

function metaSendViaWebView(promptText, conversationId, timeoutMs, cookieOverride, docIdOverride) {
    var browser = Engine.newBrowser();
    try {
        try {
            browser.block([".*\\.(png|jpe?g|gif|webp|svg|woff2?|mp4)(\\?.*)?$"]);
        } catch (eBlock) {}
        browser.launch(META_ORIGIN + "/", 25000);
        if (cookieOverride) {
            try { localCookie.setCookie(String(cookieOverride).trim()); } catch (eCk) {}
        }
        browser.callJs(META_WEB_CLIENT + "\n'ok'", 15000);
        var convId = conversationId || metaUuid();
        var docId = docIdOverride || META_DEFAULT_DOC_ID;
        browser.callJs(
            "window.__metaAi.send(" + JSON.stringify(String(promptText || "")) + "," +
            JSON.stringify(convId) + "," + JSON.stringify(docId) + "); 'ok'",
            10000
        );
        var started = Date.now();
        var limit = Math.max(timeoutMs || 60000, 60000);
        while (Date.now() - started < limit) {
            sleep(META_POLL_MS);
            if (metaTick) metaTick();
            var raw = browser.callJs("window.__metaAi.poll()", 10000);
            raw = String(raw ? raw.text() : "").replace(/"/g, "");
            if (!raw) continue;
            var state = JSON.parse(decodeURIComponent(raw));
            if (state.done) {
                if (state.text) return { text: state.text, conversationId: state.convId || convId };
                throw new Error(state.error || "meta_empty_response");
            }
        }
        throw new Error("timeout");
    } finally {
        try { browser.close(); } catch (eClose) {}
    }
}

function metaProblem(error) {
    var msg = String(error && error.message ? error.message : error);
    if (msg === "meta_no_lsd" || msg === "meta_http_401" || msg === "meta_http_403") {
        return "Chưa có phiên Meta AI hợp lệ (" + msg + "). Mở https://www.meta.ai trong trình duyệt vBook, đăng nhập rồi thử lại.";
    }
    if (msg === "timeout") {
        return "Meta AI trả lời quá lâu, thử lại sau.";
    }
    if (msg === "meta_empty_response") {
        return "Meta AI không trả nội dung (có thể doc_id GraphQL đã đổi — kiểm tra mục Meta AI doc_id trong cài đặt hoặc bật chế độ WebView).";
    }
    return msg;
}
