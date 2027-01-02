// Allin1_Trans: Muse WebView Noise_XX/WebSocket driver.
// Single global symbol: DrvMuse. Strict ES5.
var DrvMuse = (function () {
    var MUSE_CLIENT = [
        "(function () {",
        "  if (window.__muse) return;",
        "  var enc = new TextEncoder(), dec = new TextDecoder();",
        "  function cat() { var n = 0, i, o; for (i = 0; i < arguments.length; i++) n += arguments[i].length;",
        "    o = new Uint8Array(n); n = 0; for (i = 0; i < arguments.length; i++) { o.set(arguments[i], n); n += arguments[i].length; } return o; }",
        "  // X25519 (RFC 7748) on BigInt: WebCrypto's own needs iOS 17 / WebView 133.",
        "  var P = (1n << 255n) - 19n;",
        "  function mod(a) { a %= P; return a < 0n ? a + P : a; }",
        "  function pow(b, e) { var r = 1n; b = mod(b); while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; }",
        "  function le(b) { var r = 0n; for (var i = 31; i >= 0; i--) r = (r << 8n) | BigInt(b[i]); return r; }",
        "  function x25519(k, u) {",
        "    k = k.slice(); k[0] &= 248; k[31] = (k[31] & 127) | 64; u = u.slice(); u[31] &= 127;",
        "    var s = le(k), x1 = mod(le(u)), x2 = 1n, z2 = 0n, x3 = x1, z3 = 1n, swap = 0n, t;",
        "    for (var i = 254n; i >= 0n; i--) {",
        "      var bit = (s >> i) & 1n;",
        "      if (swap ^ bit) { t = x2; x2 = x3; x3 = t; t = z2; z2 = z3; z3 = t; }",
        "      swap = bit;",
        "      var A = x2 + z2, AA = A * A % P, B = mod(x2 - z2), BB = B * B % P, E = mod(AA - BB),",
        "        DA = mod(x3 - z3) * A % P, CB = (x3 + z3) * B % P;",
        "      x3 = DA + CB; x3 = x3 * x3 % P; z3 = mod(DA - CB); z3 = x1 * (z3 * z3 % P) % P;",
        "      x2 = AA * BB % P; z2 = E * ((AA + 121665n * E) % P) % P;",
        "    }",
        "    if (swap) { x2 = x3; z2 = z3; }",
        "    var r = mod(x2 * pow(z2, P - 2n)), o = new Uint8Array(32);",
        "    for (var j = 0; j < 32; j++) { o[j] = Number(r & 255n); r >>= 8n; }",
        "    return o;",
        "  }",
        "  var BASE = new Uint8Array(32); BASE[0] = 9;",
        "  function keypair() { var k = crypto.getRandomValues(new Uint8Array(32)); return { k: k, p: x25519(k, BASE) }; }",
        "  async function sha(b) { return new Uint8Array(await crypto.subtle.digest('SHA-256', b)); }",
        "  async function hmac(k, b) { var key = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);",
        "    return new Uint8Array(await crypto.subtle.sign('HMAC', key, b)); }",
        "  async function hkdf(ck, ikm) { var t = await hmac(ck, ikm), a = await hmac(t, new Uint8Array([1])); return [a, await hmac(t, cat(a, new Uint8Array([2])))]; }",
        "  function aes(k) { return crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']); }",
        "  function iv(n) { var b = new Uint8Array(12); new DataView(b.buffer).setUint32(8, n); return b; }",
        "  var NONE = new Uint8Array(0);",
        "  async function seal(k, n, b, ad) { return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv(n), additionalData: ad || NONE }, k, b)); }",
        "  async function open(k, n, b, ad) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv(n), additionalData: ad || NONE }, k, b)); }",
        "  // protobuf",
        "  function vi(n) { var o = []; n = BigInt(n); if (n < 0n) n += 1n << 64n; do { var b = Number(n & 127n); n >>= 7n; o.push(n ? b | 128 : b); } while (n); return new Uint8Array(o); }",
        "  function num(f, n) { return cat(vi(f << 3), vi(n)); }",
        "  function bin(f, b) { if (typeof b === 'string') b = enc.encode(b); return cat(vi(f << 3 | 2), vi(b.length), b); }",
        "  function parse(b) { var i = 0, o = {};",
        "    function v() { var r = 0n, s = 0n, c; do { c = b[i++]; r |= BigInt(c & 127) << s; s += 7n; } while (c & 128); return r; }",
        "    while (i < b.length) { var t = Number(v()), f = t >> 3, w = t & 7, x;",
        "      if (w === 0) x = v(); else if (w === 2) { var n = Number(v()); x = b.subarray(i, i + n); i += n; } else if (w === 1) { x = b.subarray(i, i + 8); i += 8; } else { x = b.subarray(i, i + 4); i += 4; }",
        "      (o[f] = o[f] || []).push(x); } return o; }",
        "  async function api(path, opt) {",
        "    var r = await fetch(path, Object.assign({ credentials: 'include' }, opt));",
        "    if (!r.ok) throw new Error((r.status === 401 || r.status === 403 ? 'login ' : 'http ') + path + ' ' + r.status);",
        "    return r.json();",
        "  }",
        "  // Muse's machine sleeps and restarts now and then: wake it and try again before giving up.",
        "  async function connect() {",
        "    var until = Date.now() + 60000, waits = [1000, 2000, 3000, 5000], seen = {};",
        "    for (var i = 0; ; i++) {",
        "      try { return await connectOnce(seen); } catch (e) {",
        "        var m = String(e && e.message || e), wait = waits[Math.min(i, waits.length - 1)];",
        "        if (/^login /.test(m) || /^http \\S+ 4(?!08|29)/.test(m) || Date.now() + wait > until) throw e;",
        "        if (seen.at && seen.vm && i % 4 === 0) await wake(seen).catch(function () {});",
        "        await new Promise(function (ok) { setTimeout(ok, wait); });",
        "      }",
        "    }",
        "  }",
        "  function wake(seen) { return api('/api/hatch/vm/wake', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer ' + seen.at },",
        "    body: JSON.stringify({ vm_id: seen.vm, retry_count: 0 }) }); }",
        "  async function connectOnce(seen) {",
        "    var J = { 'Content-Type': 'application/json', Accept: 'application/json' };",
        "    var both = await Promise.all([api('/api/session', { headers: J }), api('/api/auth/check', { method: 'POST', headers: J })]);",
        "    var info = both[0], at = both[1].access_token;",
        "    seen.at = at; seen.vm = info.vm_id || localStorage.getItem('vbook_muse_vm');",
        "    if (!info.vm_id) throw new Error('vm unavailable');",
        "    localStorage.setItem('vbook_muse_vm', info.vm_id);",
        "    var ht = (await api('/api/hatch/token', { method: 'POST', headers: Object.assign({ Authorization: 'Bearer ' + at }, J),",
        "      body: JSON.stringify({ vmAddress: 'wss://' + info.vm_id + '.metaaivm.com/', vmName: info.vm_id }) })).token;",
        "    var ws = new WebSocket('wss://hatch.metaaivm.com/v1/noise?vm_id=' + info.vm_id + '&auth_token=' + encodeURIComponent(ht) + '&app_id=hatch-web');",
        "    ws.binaryType = 'arraybuffer';",
        "    var inbox = [], waiter = null, onmsg = null, g = { streams: {}, next: 1, closed: false };",
        "    ws.onmessage = function (e) { var b = new Uint8Array(e.data); if (onmsg) onmsg(b); else if (waiter) { waiter(b); waiter = null; } else inbox.push(b); };",
        "    await new Promise(function (ok, no) { ws.onopen = ok; ws.onerror = function () { no(new Error('websocket refused')); };",
        "      setTimeout(function () { no(new Error('websocket timeout')); ws.close(); }, 15000); });",
        "    function recv() { return inbox.length ? Promise.resolve(inbox.shift()) : new Promise(function (ok, no) { waiter = ok; setTimeout(function () { no(new Error('handshake timeout')); }, 20000); }); }",
        "    // Noise_XX_25519_AESGCM_SHA256, initiator",
        "    var h = cat(enc.encode('Noise_XX_25519_AESGCM_SHA256'), new Uint8Array(4)), ck = h, k = null, n = 0, e = keypair(), s = keypair();",
        "    async function mixHash(b) { h = await sha(cat(h, b)); }",
        "    async function mixKey(b) { var r = await hkdf(ck, b); ck = r[0]; k = await aes(r[1]); n = 0; }",
        "    async function encH(b) { var c = k ? await seal(k, n++, b, h) : b; await mixHash(c); return c; }",
        "    async function decH(c) { var b = k ? await open(k, n++, c, h) : c; await mixHash(c); return b; }",
        "    await mixHash(NONE); await mixHash(e.p); await encH(NONE); ws.send(e.p);",
        "    var m = await recv(), re = m.slice(0, 32); await mixHash(re); await mixKey(x25519(e.k, re));",
        "    var rs = await decH(m.slice(32, 80)); await mixKey(x25519(e.k, rs)); await decH(m.slice(80));",
        "    var c1 = await encH(s.p); await mixKey(x25519(s.k, re)); ws.send(cat(c1, await encH(NONE)));",
        "    var fin = await hkdf(ck, NONE), tx = await aes(fin[0]), rx = await aes(fin[1]), tn = 0, rn = 0, out = Promise.resolve(), inn = Promise.resolve(), parts = {};",
        "    function fail(err) { g.closed = true; for (var i in g.streams) g.streams[i].fail(err); g.streams = {}; }",
        "    ws.onclose = function () { fail(new Error('connection closed')); };",
        "    function take(b) { var i = rn++; inn = inn.then(async function () {",
        "      var f = parse(await open(rx, i, b)), id = String(f[1] || 0), total = Number((f[3] || [1n])[0]) || 1, pl = (f[4] || [NONE])[0];",
        "      if (total > 1) { var q = parts[id] = parts[id] || {}; q[Number((f[2] || [0n])[0])] = pl; if (Object.keys(q).length < total) return;",
        "        pl = cat.apply(null, Array.from({ length: total }, function (_, j) { return q[j]; })); delete parts[id]; }",
        "      var sf = parse(parse(pl)[1][0]), st = g.streams[Number((sf[1] || [0n])[0])]; if (st) st.frame(sf);",
        "    }).catch(fail); }",
        "    onmsg = take; while (inbox.length) take(inbox.shift());",
        "    g.send = function (bytes) { var size = 60000, count = Math.max(1, Math.ceil(bytes.length / size)), id = crypto.getRandomValues(new Uint32Array(1))[0];",
        "      for (var i = 0; i < count; i++) (function (i) { out = out.then(async function () { ws.send(await seal(tx, tn++, cat(num(1, id), num(2, i), num(3, count), bin(4, bytes.subarray(i * size, (i + 1) * size))))); }); })(i);",
        "      return out; };",
        "    g.close = function () { ws.close(); };",
        "    function open_(verb, path, body, st) {",
        "      var id = g.next++, b = body ? enc.encode(JSON.stringify(body)) : NONE;",
        "      var hd = function (a, v) { return bin(3, cat(bin(1, a), bin(2, v))); };",
        "      var req = cat(bin(1, verb), bin(2, path), hd('x-request-id', Array.from(crypto.getRandomValues(new Uint8Array(16)), function (x) { return (x + 256).toString(16).slice(1); }).join('')),",
        "        b.length ? hd('content-type', 'application/json') : NONE, b.length ? bin(4, b) : NONE, num(5, 1));",
        "      if (g.closed) { if (st) st.fail(new Error('connection closed')); return id; }",
        "      if (st) g.streams[id] = st;",
        "      g.send(bin(2, cat(num(1, id), bin(2, req)))).catch(fail);",
        "      return id;",
        "    }",
        "    g.open = open_;",
        "    g.call = function (verb, path, body, ms) { var sidc; return new Promise(function (ok, no) {",
        "      var status = 0, got = [], st = { fail: no, frame: function (sf) {",
        "        var end = false;",
        "        if (sf[3]) { var r = parse(sf[3][0]); status = Number((r[1] || [0n])[0]); if (r[3]) got.push(r[3][0]); end = r[4] && r[4][0] === 1n; }",
        "        else if (sf[4]) { var c = parse(sf[4][0]); if (c[1]) got.push(c[1][0]); end = c[2] && c[2][0] === 1n; }",
        "        else if (sf[5]) return no(new Error('stream reset'));",
        "        if (!end) return;",
        "        var t = dec.decode(cat.apply(null, got));",
        "        if (status < 200 || status > 299) return no(new Error('gateway ' + status + ' ' + t.slice(0, 200)));",
        "        var d = t ? JSON.parse(t) : {}; ok(d.result === undefined ? d : d.result);",
        "      } };",
        "      setTimeout(function () { no(new Error('timeout ' + path)); }, ms || 30000);",
        "      sidc = open_(verb, path, body, st);",
        "    }).finally(function () { delete g.streams[sidc]; }); };",
        "    return g;",
        "  }",
        "  // One chat turn at a time; the extension drains `events` by polling.",
        "  // maxSeq: the newest event seen in this chat, across turns.",
        "  var gw = null, sid = '', turn = null, maxSeq = 0, joining = null;",
        "  function begin() { if (turn) turn.stopped = true; turn = { events: [], done: false, stopped: false, error: '', lastAt: 0, readAt: 0 }; return turn; }",
        "  function run(job) { var t = begin(); job(t).catch(function (e) { t.error = String(e && e.message || e); }); }",
        "  // Replies are read from history, as muse-cli does: side-chat replies don't reliably come as live",
        "  // events, and only history tells a reply apart from a proactive push.",
        "  // Muse's gateway drops the socket now and then (often right after a reply): reconnect on demand.",
        "  async function live() {",
        "    if (gw && !gw.closed) return gw;",
        "    if (!joining) joining = connect().finally(function () { joining = null; });",
        "    gw = await joining; return gw;",
        "  }",
        "  // Two reads unanswered in a row: the socket is dead without having said so.",
        "  var silent = 0;",
        "  async function history(limit, ms) {",
        "    var g = await live();",
        "    try { var h = await g.call('GET', '/chat/history?limit=' + limit + '&session_id=' + encodeURIComponent(sid), null, ms); silent = 0; return h; }",
        "    catch (e) { if (/^timeout /.test(e.message) && ++silent >= 2) { silent = 0; g.closed = true; g.close(); } throw e; }",
        "  }",
        "  function lastSeq(h) { var m = 0; (h.chat_events || []).forEach(function (e) { m = Math.max(m, e.seq || 0); }); return m; }",
        "  function replyOf(e, base) {",
        "    var p = e.payload || {}, id = p.message_id || e.message_id || ('seq' + e.seq), to = e.reply_to_message_id || p.reply_to_message_id;",
        "    if (e.event_name !== 'message.assistant' || (e.seq || 0) <= base || (to && to === id) || !p.status) return null;",
        "    var text = p.display_text || p.content || '';",
        "    return text ? { id: id, seq: e.seq, text: String(text) } : null;",
        "  }",
        "  // A turn is done once a read made `quiet` ms after the last reply brings nothing new, or well",
        "  // after that when reads keep failing.",
        "  var QUIET = 3500, POLL = 700;",
        "  async function follow(t, base) {",
        "    var seen = {};",
            "    while (!t.done && !t.stopped) {",
        "      await new Promise(function (ok) { setTimeout(ok, POLL); });",
        "      var h = null, at = Date.now(); try { h = await history(15, 4000); } catch (e) { if (/^login |gateway 404|not_found/.test(e.message)) throw e; }",
        "      // Another turn may have begun during the read: its replies are not this one's.",
        "      if (t.stopped) return;",
        "      if (h) {",
        "      t.readAt = at;",
        "      if (!t.acked && lastSeq(h) <= base && at - t.sentAt > 12000) throw new Error('message not delivered');",
        "      maxSeq = Math.max(maxSeq, lastSeq(h));",
        "      var evs = (h.chat_events || []).slice().sort(function (x, y) { return (x.seq || 0) - (y.seq || 0); });",
        "      for (var i = 0; i < evs.length; i++) { var r = replyOf(evs[i], base);",
        "        if (!r || seen[r.id]) continue; seen[r.id] = 1; t.lastAt = Date.now();",
        "        t.events.push({ id: r.id, text: r.text }); t.events.push({ id: r.id, end: 1 }); }",
        "      }",
        "    }",
        "  }",
        "  window.__muse = {",
        "    open: function (session, title) { run(async function (t) {",
        "      gw = await live(); sid = session; maxSeq = 0;",
        "      if (sid) try { maxSeq = lastSeq(await history(1)); }",
        "        catch (e) { if (!/gateway 404|not_found/.test(e.message)) throw e; sid = ''; }",
        "      var reused = !!sid, named = null;",
        "      if (!sid) { var s = await gw.call('POST', '/session/start', { method: '/api/session/start', params: { origin: 'fresh', lifecycle: 'persistent' } });",
        "        sid = s.session_id || s.id; if (!sid) throw new Error('no side chat');",
        "        named = gw.call('POST', '/session/rename', { session_id: sid, title: title }).catch(function () {}); }",
        "      await named;",
        "      t.events.push({ session: sid, reused: reused }); t.done = true;",
        "    }); return 'ok'; },",
        "    send: function (text, quiet) { run(async function (t) {",
        "      t.quiet = quiet || QUIET;",
        "      // `open` and earlier turns already know the newest event; a failed read here is no reason to stop.",
        "      var base = maxSeq; try { base = Math.max(base, lastSeq(await history(1, 3000))); } catch (e) { if (/^login /.test(e.message)) throw e; }",
        "      var post = async function () { await live(); t.sentAt = Date.now();",
        "      gw.open('POST', '/chat/stream', { items: [{ type: 'text', text: text }], node_id: 'vbook', capabilities: {}, session_id: sid }, { fail: function () {}, frame: function (f) {",
        "        var r = f[3] && parse(f[3][0]), c = r ? Number((r[1] || [0n])[0]) : 0;",
        "        if (c > 199 && c < 300) t.acked = true;",
        "        if (c > 299) t.error = 'gateway ' + c + ' ' + (r[3] ? dec.decode(r[3][0]).slice(0, 200) : '');",
        "      } }); };",
        "      await post();",
        "      // Nothing reached the chat, so sending again cannot ask twice.",
        "      try { await follow(t, base); } catch (e) { if (e.message !== 'message not delivered') throw e; await post(); await follow(t, base); }",
        "    }); return 'ok'; },",
        "    poll: function () {",
        "      var t = turn;",
        "      if (!t) return encodeURIComponent(JSON.stringify({ events: [], done: true, error: 'no_turn' }));",
        "      if (t.lastAt && (t.readAt - t.lastAt > t.quiet || Date.now() - t.lastAt > t.quiet + 12000)) t.done = true;",
        "      return encodeURIComponent(JSON.stringify({ events: t.events.splice(0), done: t.done, error: t.error }));",
        "    },",
        "    remove: function () { run(async function (t) { await live(); await gw.call('POST', '/session/delete', { method: '/api/session/delete', session_id: sid }); t.done = true; }); return 'ok'; },",
        "    removeById: function (targetSid) { run(async function (t) { if (!targetSid) { t.done = true; return; } var g = await live(); try { await g.call('POST', '/session/delete', { method: '/api/session/delete', session_id: targetSid }); } catch (e) { if (/^timeout /.test(String(e && e.message || e))) { g.closed = true; try { g.close(); } catch (_) {} } throw e; } t.done = true; }); return 'ok'; },",
        "    stop: function () { if (turn) turn.stopped = true; if (gw && !gw.closed && sid) { gw.call('POST', '/chat/cancel', { session_id: sid }).catch(function () {}); } return 'ok'; }",
        "  };",
        "})();"
    ].join("\n");

    var POLL_MS = 250;
    var OPEN_TIMEOUT = 120000;
    var TIMEOUT = 300000;
    var CHAT_PREFIX = "a1_chat_muse_";
    var CNT_PREFIX = "a1_muse_cnt_";
    var WARM_PREFIX = "a1_muse_warm_";

    function isKeepChat() {
        return CoreCfg.cfgBool("muse_keep_chat", true);
    }

    function isTwoPhaseEnabled() {
        return CoreCfg.cfgBool("muse_two_phase_warmup", false);
    }

    function getRotateLimit() {
        return CoreCfg.cfgInt("muse_rotate_chapters", 25, 0, 200);
    }

    function getChatState(chatKey) {
        if (!chatKey) {
            return { session: "", count: 0, styleId: "", warmed: false, needsRotation: false };
        }
        var session = String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim();
        var count = parseInt(CoreEnv.privGet(CNT_PREFIX + chatKey) || "0", 10);
        if (isNaN(count) || count < 0) count = 0;
        var warmObj = CoreEnv.safeJsonParse(CoreEnv.privGet(WARM_PREFIX + chatKey)) || {};
        var limit = getRotateLimit();
        return {
            session: session,
            count: count,
            styleId: String(warmObj.styleId || ""),
            warmed: !!warmObj.warmed && !!session,
            needsRotation: !!session && limit > 0 && count >= limit
        };
    }

    function needsWarmup(chatKey, styleId, ignoreRotation) {
        if (!isTwoPhaseEnabled()) return false;
        if (!chatKey) return false;
        var st = getChatState(chatKey);
        if (!st.session || !st.warmed) return true;
        if (!ignoreRotation && st.needsRotation) return true;
        if (styleId && st.styleId !== styleId) return true;
        return false;
    }

    function markWarmupState(chatKey, styleId, didWarmup, reused) {
        if (!chatKey) return;
        if (didWarmup) {
            CoreEnv.privSet(WARM_PREFIX + chatKey, JSON.stringify({
                warmed: true,
                styleId: String(styleId || ""),
                at: Date.now()
            }));
        } else if (reused === false) {
            CoreEnv.privRemove(WARM_PREFIX + chatKey);
            CoreEnv.privSet(CNT_PREFIX + chatKey, "0");
        }
    }

    function incrementChapterCount(chatKey) {
        if (!chatKey) return 0;
        var count = parseInt(CoreEnv.privGet(CNT_PREFIX + chatKey) || "0", 10);
        if (isNaN(count) || count < 0) count = 0;
        count += 1;
        CoreEnv.privSet(CNT_PREFIX + chatKey, String(count));
        return count;
    }

    function markTurnSuccess(chatKey, styleId, didWarmup, reused) {
        markWarmupState(chatKey, styleId, didWarmup, reused);
        incrementChapterCount(chatKey);
    }

    function clearLocalChat(chatKey) {
        if (!chatKey) return;
        CoreEnv.privRemove(CHAT_PREFIX + chatKey);
        CoreEnv.privRemove(CNT_PREFIX + chatKey);
        CoreEnv.privRemove(WARM_PREFIX + chatKey);
    }

    function openPage(browser) {
        var sess = String(CoreCfg.cfg("muse_session", "")).trim().replace(/^hatch_sess=/, "").replace(/;.*$/, "");
        if (sess) {
            CoreEnv.injectCookieOnce("muse", "https://muse.ai/robots.txt", "hatch_sess=" + sess);
        }
        browser.launchAsync("https://muse.ai/robots.txt");
        var ready = false;
        for (var i = 0; i < 100 && !ready; i++) {
            try { sleep(200); } catch (e) {}
            var where = browser.callJs("location.href + ' ' + document.readyState", 5000);
            ready = /muse\.ai\/robots\.txt (interactive|complete)/.test(String(where ? where.text() : ""));
        }
        if (!ready) throw new Error("login cannot open muse.ai");
        browser.callJs(MUSE_CLIENT + "\n'ok'", 15000);
    }

    function callPage(browser, call, timeout, reader, tickFn) {
        var events = [];
        var started = Date.now();
        browser.callJs("window.__muse." + call, 10000);
        while (Date.now() - started < timeout) {
            try { sleep(POLL_MS); } catch (e) {}
            if (tickFn) tickFn();
            var raw = browser.callJs("window.__muse.poll()", 10000);
            raw = String(raw ? raw.text() : "").replace(/"/g, "");
            if (!raw) continue;
            var state = JSON.parse(decodeURIComponent(raw));
            for (var i = 0; i < state.events.length; i++) {
                if (reader) reader.take(state.events[i]);
                else events.push(state.events[i]);
            }
            if (state.error) throw new Error(state.error);
            if (state.done || (reader && reader.complete && reader.complete())) return events;
        }
        browser.callJs("window.__muse.stop()", 5000);
        throw new Error("timeout");
    }

    function classify(err) {
        var msg = String(err && err.message ? err.message : err);
        if (msg.indexOf("login ") >= 0 || msg.indexOf("401") >= 0 || msg.indexOf("403") >= 0) {
            return { kind: "auth", message: "Chưa đăng nhập Muse. Mở https://muse.ai trong trình duyệt vBook, đăng nhập rồi thử lại." };
        }
        if (msg.indexOf("429") >= 0 || msg.indexOf("quota") >= 0) {
            return { kind: "quota", message: "Muse đang giới hạn lượt: " + msg };
        }
        if (msg === "timeout" || /websocket|handshake|Failed to fetch|Load failed/i.test(msg)) {
            return { kind: "transport", message: "Muse lỗi kết nối/timeout: " + msg };
        }
        return { kind: "server", message: "Muse: " + msg };
    }

    function chatTitle() {
        var info = CoreEnv.getBookInfo();
        return (info && info.title) ? info.title : "Allin1_Trans";
    }

    // Lock-safe server-side deletion of a poisoned/expired/rotated Muse side chat.
    // Short-circuits in 0ms when no session is stored; never spawns a second WebView if lock is busy.
    function purgePoisonedChat(chatKey, opts) {
        if (!chatKey) return { localCleared: false, serverDeleted: false, reason: "empty_key" };
        var session = String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim();
        if (!session) {
            clearLocalChat(chatKey);
            return { localCleared: true, serverDeleted: false, reason: "no_session" };
        }
        var o = opts || {};
        var lockWait = o.lockWaitMs || 20000;
        var delTimeout = o.timeoutMs || 15000;
        var lock = CoreEnv.lockAcquire("muse", chatKey, lockWait);
        if (!lock) {
            clearLocalChat(chatKey);
            CoreEnv.log("[Allin1_Trans] purgePoisonedChat: lock busy, cleared local only (" + chatKey + ")");
            return { localCleared: true, serverDeleted: false, reason: "busy" };
        }
        var browser = null;
        try {
            session = String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim() || session;
            clearLocalChat(chatKey);
            browser = Engine.newBrowser();
            openPage(browser);
            callPage(browser, "removeById(" + JSON.stringify(session) + ")", delTimeout, null, function () { lock.renew(); });
            return { localCleared: true, serverDeleted: true, reason: "deleted" };
        } catch (e) {
            var errMsg = String(e && e.message ? e.message : e);
            CoreEnv.log("[Allin1_Trans] purgePoisonedChat note: " + errMsg);
            return { localCleared: true, serverDeleted: false, reason: "error", error: errMsg };
        } finally {
            if (browser) { try { browser.close(); } catch (e2) {} }
            lock.release();
        }
    }

    function request(body, timeout, chatKey, isWhole, opts) {
        var o = opts || {};
        var kept = !!chatKey && !o.ephemeral;
        var lock = kept ? CoreEnv.lockAcquire("muse", chatKey, Math.min(timeout || TIMEOUT, 180000)) : null;
        if (kept && !lock) {
            return { text: "", kind: "busy", error: "Muse đang bận dịch phần khác của truyện, thử lại sau.", session: "", reused: false };
        }
        var sending = false;
        var opened = false;
        var browser = Engine.newBrowser();
        var tickFn = lock ? function () { lock.renew(); } : null;
        var activeSid = "";
        var reused = false;
        try {
            openPage(browser);
            var session = kept ? String(CoreEnv.privGet(CHAT_PREFIX + chatKey) || "").trim() : "";
            if (o.forceFresh && session) {
                if (o.deleteOldOnServer !== false) {
                    try {
                        callPage(browser, "removeById(" + JSON.stringify(session) + ")", 15000, null, tickFn);
                    } catch (eDel) {}
                }
                clearLocalChat(chatKey);
                session = "";
            }
            var ev = callPage(browser, "open(" + JSON.stringify(session) + "," + JSON.stringify(chatTitle()) + ")", OPEN_TIMEOUT, null, tickFn);
            opened = true;
            if (ev && ev[0]) {
                activeSid = String(ev[0].session || "");
                reused = !!ev[0].reused;
                if (kept && activeSid) CoreEnv.privSet(CHAT_PREFIX + chatKey, activeSid);
            }
            var ids = [];
            var texts = {};
            var whole = false;
            var quietArg = o.warmup ? ",18000" : (isWhole ? ",15000" : "");
            sending = true;
            callPage(browser, "send(" + JSON.stringify(body) + quietArg + ")", Math.max(timeout || 0, 60000), {
                take: function (e) {
                    if (e.end && isWhole && texts[e.id]) whole = isWhole(texts[e.id]);
                    if (!e.text) return;
                    if (texts[e.id] === undefined) { ids.push(e.id); texts[e.id] = ""; }
                    texts[e.id] += e.text;
                },
                complete: function () { return whole; }
            }, tickFn);
            sending = false;
            var parts = [];
            for (var i = 0; i < ids.length; i++) parts.push(texts[ids[i]].trim());
            var out = parts.join("\n").replace(/^<(input|result|output)>\s*|\s*<\/(input|result|output)>$/g, "");
            return { text: out, kind: "", error: "", session: activeSid, reused: reused };
        } catch (e) {
            var c = classify(e);
            return { text: "", kind: c.kind, error: c.message, session: activeSid, reused: reused };
        } finally {
            if (sending) {
                try { browser.callJs("window.__muse.stop()", 5000); sleep(1000); } catch (e1) {}
            }
            if (opened && !kept) {
                try { callPage(browser, "remove()", 10000, null, null); } catch (e2) {}
            }
            try { browser.close(); } catch (e3) {}
            if (lock) lock.release();
        }
    }

    function resetChat(bookId, to, opts) {
        return purgePoisonedChat(String(bookId || "global") + "_" + String(to || "vi"), opts || { lockWaitMs: 10000, timeoutMs: 15000 });
    }

    return {
        id: "muse",
        name: "Muse",
        timeout: TIMEOUT,
        isKeepChat: isKeepChat,
        isTwoPhaseEnabled: isTwoPhaseEnabled,
        getRotateLimit: getRotateLimit,
        getChatState: getChatState,
        needsWarmup: needsWarmup,
        markWarmupState: markWarmupState,
        incrementChapterCount: incrementChapterCount,
        markTurnSuccess: markTurnSuccess,
        clearLocalChat: clearLocalChat,
        purgePoisonedChat: purgePoisonedChat,
        request: request,
        resetChat: resetChat
    };
})();
