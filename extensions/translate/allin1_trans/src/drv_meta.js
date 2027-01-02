// Allin1_Trans: Meta AI Next.js Ecto + Kadabra DGW WebView driver (with legacy fetch fallback).
// Single global symbol: DrvMeta. Strict ES5.
var DrvMeta = (function () {
    var ORIGIN = "https://www.meta.ai";
    var GRAPHQL_URL = ORIGIN + "/api/graphql/";
    var DEFAULT_DOC_ID = "7783822248314888";
    var SESSION_KEY = "a1_meta_session_v1";
    var SESSION_TTL = 30 * 60 * 1000;
    var POLL_MS = 300;
    var TIMEOUT = 180000;
    var CHAT_PREFIX = "a1_chat_meta_";
    var CNT_PREFIX = "a1_meta_cnt_";

    // Injected into https://www.meta.ai/ (Next.js Ecto + WASM DGW SPA).
    // Uses Meta's live React Fiber composer callbacks + Relay Store AssistantMessage records.
    var META_WEB_CLIENT = [
        "(function(){",
        "  if (window.__metaEcto) return;",
        "  var st = null;",
        "  function findCtx() {",
        "    var ta = document.querySelector('textarea');",
        "    if (!ta) return null;",
        "    var ks = Object.keys(ta);",
        "    var fkey = '';",
        "    for (var i = 0; i < ks.length; i++) { if (ks[i].indexOf('__reactFiber') === 0) { fkey = ks[i]; break; } }",
        "    if (!fkey) return null;",
        "    var cur = ta[fkey], props = null, relayEnv = null, auth = null, d = 0;",
        "    while (cur && d < 280) {",
        "      var p = cur.memoizedProps;",
        "      if (p) {",
        "        if (!props && (typeof p.onCreateConversation === 'function' || typeof p.onSendMessage === 'function')) props = p;",
        "        if (!relayEnv && p.value && p.value.environment && typeof p.value.environment.getStore === 'function') relayEnv = p.value.environment;",
        "        if (!relayEnv && p.environment && typeof p.environment.getStore === 'function') relayEnv = p.environment;",
        "        if (!auth && p.value && typeof p.value === 'object' && typeof p.value.isAuthenticated === 'boolean') auth = p.value;",
        "      }",
        "      cur = cur.return; d++;",
        "    }",
        "    return { props: props, relayEnv: relayEnv, auth: auth };",
        "  }",
        "  function snapshotSeen(relayEnv) {",
        "    var seen = {};",
        "    try {",
        "      var src = relayEnv.getStore().getSource();",
        "      var ids = src.getRecordIDs ? src.getRecordIDs() : [];",
        "      for (var i = 0; i < ids.length; i++) {",
        "        var r = src.get(ids[i]);",
        "        if (r && r.__typename === 'AssistantMessage') seen[ids[i]] = 1;",
        "      }",
        "    } catch (e) {}",
        "    return seen;",
        "  }",
        "  function findNewAssistant(relayEnv, seen, cid) {",
        "    var best = null;",
        "    try {",
        "      var src = relayEnv.getStore().getSource();",
        "      var ids = src.getRecordIDs ? src.getRecordIDs() : [];",
        "      for (var i = 0; i < ids.length; i++) {",
        "        var id = ids[i];",
        "        if (seen[id]) continue;",
        "        var r = src.get(id);",
        "        if (!r || r.__typename !== 'AssistantMessage') continue;",
        "        if (cid && r.conversationId && r.conversationId !== cid) continue;",
        "        best = r;",
        "      }",
        "    } catch (e) {}",
        "    return best;",
        "  }",
        "  window.__metaEcto = {",
        "    ready: function() {",
        "      var c = findCtx();",
        "      if (!c || !c.props || !c.relayEnv) return '0';",
        "      if (c.auth && c.auth.isAuthenticated === false) return 'noauth';",
        "      return '1';",
        "    },",
        "    send: function(prompt, mode, existingCid) {",
        "      var c = findCtx();",
        "      st = { done: false, error: '', text: '', cid: existingCid || '', viaExisting: false, cbDone: false, cbErr: false, seen: {}, relayEnv: c ? c.relayEnv : null, startedAt: Date.now(), settledAt: 0 };",
        "      if (!c || !c.props || !c.relayEnv) { st.error = 'meta_ecto_not_ready'; st.done = true; return; }",
        "      if (c.auth && c.auth.isAuthenticated === false) { st.error = 'meta_not_logged_in'; st.done = true; return; }",
        "      st.seen = snapshotSeen(c.relayEnv);",
        "      var useMode = mode || c.props.mode || 'think_fast';",
        "      var onExisting = !!(existingCid && location.pathname.indexOf('/prompt/' + existingCid) === 0 && typeof c.props.onSendMessage === 'function');",
        "      var cb = function(isErr, detail) {",
        "        st.cbDone = true;",
        "        st.cbErr = (isErr === true);",
        "        if (st.cbErr && detail) st.error = String(detail);",
        "      };",
        "      try {",
        "        if (onExisting) {",
        "          st.viaExisting = true;",
        "          c.props.onSendMessage(String(prompt || ''), useMode, cb, undefined, null, null, null, null, Date.now(), undefined, null, 'KADABRA__CONVERSATION__INPUT_BAR', 'user_input');",
        "        } else if (typeof c.props.onCreateConversation === 'function') {",
        "          st.cid = '';",
        "          c.props.onCreateConversation({",
        "            prompt: String(prompt || ''),",
        "            content: String(prompt || ''),",
        "            mode: useMode,",
        "            entryPoint: 'KADABRA__HOME__UNIFIED_INPUT_BAR',",
        "            promptType: 'user_input',",
        "            submitTimestamp: Date.now(),",
        "            onStart: function(id) { if (id) st.cid = String(id); },",
        "            onSendAccepted: function(id) { if (id && !st.cid) st.cid = String(id); },",
        "            onStreamStart: function() {},",
        "            onStreamComplete: function() { st.cbDone = true; },",
        "            onStreamError: function(err) { st.error = String(err || 'meta_stream_error'); st.cbDone = true; st.cbErr = true; },",
        "            callback: cb",
        "          });",
        "        } else {",
        "          st.error = 'meta_ecto_no_handler'; st.done = true;",
        "        }",
        "      } catch (e) {",
        "        st.error = 'meta_ecto_dispatch:' + String(e && e.message ? e.message : e);",
        "        st.done = true;",
        "      }",
        "    },",
        "    poll: function() {",
        "      if (!st) return encodeURIComponent(JSON.stringify({ done: true, error: 'meta_no_state', text: '', cid: '' }));",
        "      if (!st.done && st.relayEnv) {",
        "        var am = findNewAssistant(st.relayEnv, st.seen, st.cid);",
        "        if (am) {",
        "          if (!st.cid && am.conversationId) st.cid = String(am.conversationId);",
        "          if (typeof am.content === 'string' && am.content) st.text = am.content;",
        "          var ss = String(am.streamingState || '');",
        "          if (ss === 'ERROR' || ss === 'FAILED') {",
        "            st.error = String(am.errorMessage || am.error || 'meta_stream_error');",
        "            st.done = true;",
        "          } else if ((ss === 'DONE' || am.latencyStreamComplete > 0) && st.text) {",
        "            if (!st.settledAt) st.settledAt = Date.now();",
        "            if (Date.now() - st.settledAt >= 250) st.done = true;",
        "          }",
        "        }",
        "        if (!st.done && st.cbDone) {",
        "          if (st.cbErr && !st.text) {",
        "            st.error = st.error || (st.viaExisting ? 'meta_existing_conv_failed' : 'meta_dgw_send_failed');",
        "            st.done = true;",
        "          } else if (!st.cbErr && st.text) {",
        "            if (!st.settledAt) st.settledAt = Date.now();",
        "            if (Date.now() - st.settledAt >= 350) st.done = true;",
        "          }",
        "        }",
        "      }",
        "      return encodeURIComponent(JSON.stringify({ done: st.done, error: st.error, text: st.text, cid: st.cid, viaExisting: st.viaExisting }));",
        "    }",
        "  };",
        "})();"
    ].join("\n");

    function isKeepChat() {
        return CoreCfg.cfgBool("meta_keep_chat", true);
    }

    function isTwoPhaseEnabled() {
        return false;
    }

    function getRotateLimit() {
        return CoreCfg.cfgInt("meta_rotate_chapters", 25, 0, 200);
    }

    function getChatState(chatKey) {
        if (!chatKey) {
            return { session: "", count: 0, needsRotation: false };
        }
        var session = String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim();
        var count = parseInt(CoreEnv.privGet(CNT_PREFIX + chatKey) || "0", 10);
        if (isNaN(count) || count < 0) count = 0;
        var limit = getRotateLimit();
        return {
            session: session,
            count: count,
            needsRotation: !!session && limit > 0 && count >= limit
        };
    }

    function incrementChapterCount(chatKey) {
        if (!chatKey) return 0;
        var count = parseInt(CoreEnv.privGet(CNT_PREFIX + chatKey) || "0", 10);
        if (isNaN(count) || count < 0) count = 0;
        count += 1;
        CoreEnv.privSet(CNT_PREFIX + chatKey, String(count));
        return count;
    }

    function clearLocalChat(chatKey) {
        if (!chatKey) return;
        CoreEnv.privRemove(CHAT_PREFIX + chatKey);
        CoreEnv.privRemove(CNT_PREFIX + chatKey);
    }

    function purgePoisonedChat(chatKey) {
        if (!chatKey) return { localCleared: false, serverDeleted: false, reason: "empty_key" };
        clearLocalChat(chatKey);
        return { localCleared: true, serverDeleted: false, reason: "local_only" };
    }

    function metaMode() {
        var raw = CoreCfg.modeId(CoreCfg.cfg("meta_mode", "think_fast"), "think_fast");
        return raw === "think_hard" ? "think_hard" : "think_fast";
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

    function sendLegacyFetch(promptText, convId, timeoutMs, docIdOverride, tickFn) {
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

    function runEctoTurn(browser, url, promptText, mode, existingCid, limitMs, tickFn) {
        browser.launch(url, 25000);
        var waitStart = Date.now();
        var readyState = "0";
        while (Date.now() - waitStart < 12000) {
            try { sleep(350); } catch (e0) {}
            if (tickFn) tickFn();
            try {
                browser.callJs(META_WEB_CLIENT + "\n'ok'", 10000);
                var r = browser.callJs("window.__metaEcto ? window.__metaEcto.ready() : '0'", 5000);
                readyState = String(r ? r.text() : "").replace(/"/g, "").trim();
                if (readyState === "1" || readyState === "noauth") break;
            } catch (eW) {}
        }
        if (readyState === "noauth") throw new Error("meta_not_logged_in");
        if (readyState !== "1") throw new Error("meta_ecto_not_ready");

        browser.callJs(
            "window.__metaEcto.send(" +
            JSON.stringify(String(promptText || "")) + "," +
            JSON.stringify(String(mode || "think_fast")) + "," +
            JSON.stringify(String(existingCid || "")) + "); 'ok'",
            10000
        );

        var started = Date.now();
        var limit = Math.max(limitMs || 90000, 30000);
        while (Date.now() - started < limit) {
            try { sleep(POLL_MS); } catch (e1) {}
            if (tickFn) tickFn();
            var raw = browser.callJs("window.__metaEcto ? window.__metaEcto.poll() : ''", 10000);
            raw = String(raw ? raw.text() : "").replace(/"/g, "").trim();
            if (!raw) continue;
            var st = CoreEnv.safeJsonParse(decodeURIComponent(raw));
            if (!st) continue;
            if (st.done) {
                if (st.text) return { text: st.text, conversationId: st.cid || existingCid || "" };
                throw new Error(st.error || "meta_empty_response");
            }
        }
        throw new Error("timeout");
    }

    function sendEctoWebView(promptText, convId, timeoutMs, mode, tickFn) {
        var browser = Engine.newBrowser();
        try {
            try { browser.block([".*\\.(png|jpe?g|gif|webp|svg|woff2?|mp4)(\\?.*)?$"]); } catch (eB) {}
            if (convId) {
                try {
                    return runEctoTurn(browser, ORIGIN + "/prompt/" + encodeURIComponent(convId), promptText, mode, convId, timeoutMs, tickFn);
                } catch (eExist) {
                    var em = String(eExist && eExist.message ? eExist.message : eExist);
                    if (em === "meta_not_logged_in" || em === "timeout") throw eExist;
                    // Saved conversation expired/failed -> cleanly start a fresh conversation on home page
                    return runEctoTurn(browser, ORIGIN + "/", promptText, mode, "", timeoutMs, tickFn);
                }
            }
            return runEctoTurn(browser, ORIGIN + "/", promptText, mode, "", timeoutMs, tickFn);
        } finally {
            try { browser.close(); } catch (eC) {}
        }
    }

    function classify(err) {
        var msg = String(err && err.message ? err.message : err);
        if (msg === "meta_not_logged_in" || msg === "meta_no_lsd" || msg === "meta_http_401" || msg === "meta_http_403") {
            return { kind: "auth", message: "Chưa đăng nhập Meta AI (" + msg + "). Mở https://www.meta.ai trong trình duyệt vBook, đăng nhập rồi thử lại." };
        }
        if (msg === "meta_http_429" || /quota|rate.?limit|upsell/i.test(msg)) {
            return { kind: "quota", message: "Meta AI giới hạn lượt (" + msg + ")." };
        }
        if (msg === "timeout" || msg === "meta_http_0" || msg === "meta_http_504" || msg === "meta_ecto_not_ready") {
            return { kind: "transport", message: "Meta AI lỗi kết nối/timeout: " + msg };
        }
        return { kind: "server", message: "Meta AI: " + msg };
    }

    function request(body, timeout, chatKey, isWhole, opts) {
        var o = opts || {};
        var kept = !!chatKey && !o.ephemeral;
        var lock = kept ? CoreEnv.lockAcquire("meta", chatKey, Math.min(timeout || TIMEOUT, 180000)) : null;
        if (kept && !lock) {
            return { text: "", kind: "busy", error: "Meta AI đang bận dịch phần khác của truyện, thử lại sau.", session: "", reused: false };
        }
        var ck = String(CoreCfg.cfg("meta_cookie", "")).trim();
        if (ck) CoreEnv.injectCookieOnce("meta", ORIGIN + "/", ck);

        var transport = String(CoreCfg.cfg("meta_transport", "ecto") || "ecto").toLowerCase();
        var docId = String(CoreCfg.cfg("meta_doc_id", "")).trim();
        var mode = metaMode();
        var convId = kept ? String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim() : "";
        if (o.forceFresh && kept) {
            clearLocalChat(chatKey);
            convId = "";
        }
        var tickFn = lock ? function () { lock.renew(); } : null;

        try {
            var res = null;
            if (transport === "legacy_fetch" || transport === "fetch") {
                res = sendLegacyFetch(body, convId, timeout, docId, tickFn);
            } else {
                res = sendEctoWebView(body, convId, timeout, mode, tickFn);
            }
            var newCid = String((res && res.conversationId) || "");
            var reused = !!(convId && newCid && newCid === convId);
            if (kept && newCid) {
                if (convId && !reused) CoreEnv.privSet(CNT_PREFIX + chatKey, "0");
                CoreEnv.privSet(CHAT_PREFIX + chatKey, newCid);
            }
            var out = String((res && res.text) || "").trim().replace(/^<(input|result|output)>\s*|\s*<\/(input|result|output)>$/g, "");
            return { text: out, kind: "", error: "", session: newCid, reused: reused };
        } catch (e) {
            var c = classify(e);
            return { text: "", kind: c.kind, error: c.message, session: "", reused: false };
        } finally {
            if (lock) lock.release();
        }
    }

    function resetChat(bookId, to) {
        return purgePoisonedChat(String(bookId || "global") + "_" + String(to || "vi"));
    }

    return {
        id: "meta",
        name: "Meta AI",
        timeout: TIMEOUT,
        isKeepChat: isKeepChat,
        isTwoPhaseEnabled: isTwoPhaseEnabled,
        getRotateLimit: getRotateLimit,
        getChatState: getChatState,
        incrementChapterCount: incrementChapterCount,
        clearLocalChat: clearLocalChat,
        purgePoisonedChat: purgePoisonedChat,
        request: request,
        resetChat: resetChat
    };
})();
