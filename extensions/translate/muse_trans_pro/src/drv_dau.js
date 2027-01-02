// Muse Trans Pro: Dau Offline ONNX driver (:8792).
// Exact UTF-16 offset-preserving chunking (no trim, no CRLF normalize, no invisible strip, no surrogate split),
// epoch-snapshotted /name mixin, /tra (1.5s), source-sentence contextual Han repair, /loc, /ten, /xem.moHinh.
// Single global symbol: DrvDau. Strict ES5.
var DrvDau = (function () {
    var CHUNK_MAX = 1500;
    var OFFLINE_MSG = "Bộ dịch Đậu đang tắt. Mở app Đậu translate một lần rồi thử lại.";
    var PRIV_GENRE = "mtp_dau_genre:";
    var PRIV_ALIVE = "mtp_dau_alive_at";
    var PRIV_DOWN = "mtp_dau_down_at";
    var PROBE_TTL_MS = 15000;

    function baseUrl() {
        var port = CoreCfg.cfgInt("dau_port", 8792, 1, 65535);
        return "http://127.0.0.1:" + port;
    }

    function secret() {
        return String(CoreCfg.cfg("dau_secret", "")).trim();
    }

    function cacheMb() {
        var raw = String(CoreCfg.cfg("dau_cache_mb", "30 MB"));
        var n = parseInt(raw, 10);
        if (n > 0) return n;
        return raw.indexOf("Không") === 0 ? 0 : -1;
    }

    function filterJunkFlag() {
        return String(CoreCfg.cfg("dau_filter_junk", "Bỏ")).indexOf("Giữ") !== 0;
    }

    function post(path, payload, timeoutMs) {
        var tMs = typeof timeoutMs === "number" && timeoutMs > 0 ? timeoutMs : CoreCfg.cfgInt("dau_chunk_timeout_ms", 20000, 1000, 120000);
        try {
            var res = fetch(baseUrl() + path, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json; charset=utf-8",
                    "X-Ma": secret()
                },
                body: JSON.stringify(payload || {}),
                timeout: tMs
            });
            if (!res) {
                CoreEnv.privSet(PRIV_DOWN, String(Date.now()));
                return null;
            }
            if (Number(res.status || 0) === 403 || Number(res.status || 0) === 401) {
                return { ok: false, authError: true, error: "Sai Mã bí mật (X-Ma) của Đậu translate. Kiểm tra lại trong cài đặt." };
            }
            if (!res.ok) {
                return { ok: false, error: "Đậu trả HTTP " + res.status };
            }
            CoreEnv.privSet(PRIV_ALIVE, String(Date.now()));
            CoreEnv.privSet(PRIV_DOWN, "0");
            return typeof res.json === "function" ? res.json() : CoreEnv.safeJsonParse(res.text());
        } catch (e) {
            CoreEnv.privSet(PRIV_DOWN, String(Date.now()));
            return null;
        }
    }

    function isLikelyDown() {
        var d = parseInt(CoreEnv.privGet(PRIV_DOWN) || "0", 10);
        var a = parseInt(CoreEnv.privGet(PRIV_ALIVE) || "0", 10);
        if (d > a && Date.now() - d < PROBE_TTL_MS) return true;
        return false;
    }

    function readNghiaMap(scope) {
        var out = {};
        var rows = CoreEnv.dbList(scope || "", "nghia", 3000);
        for (var i = 0; i < rows.length; i++) {
            var k = String(rows[i].key || "").trim();
            if (k && rows[i].value !== undefined && rows[i].value !== null) {
                out[k] = String(rows[i].value);
            }
        }
        return out;
    }

    function bookIntro() {
        var s = "";
        var info = CoreEnv.getBookInfo();
        if (info) {
            s = [info.title || "", info.description || ""].join("\n");
        }
        var titles = CoreEnv.collectTocTitles(300);
        if (titles.length > 0) s += "\n" + titles.join("\n");
        return s.slice(0, 20000);
    }

    // Build /name table using epoch-snapshotted T0-T1 mixin in `name` slot (NOT `nghia`, fix H8).
    function buildNameTable(bookId, forceRefreshMixin) {
        var bId = String(bookId || "");
        var b = {
            bookId: bId,
            name: {},
            vp: {},
            nghia: bId ? readNghiaMap(bId) : {},
            chung: readNghiaMap("")
        };
        var vp = CoreMemory.safeQtVp();
        var vpKeys = Object.keys(vp);
        for (var i = 0; i < vpKeys.length; i++) b.vp[vpKeys[i]] = String(vp[vpKeys[i]]);

        var qtN = CoreMemory.safeQtNames();
        var qKeys = Object.keys(qtN);
        for (var q = 0; q < qKeys.length; q++) {
            if (CoreLang.hasHan(qKeys[q])) b.name[qKeys[q]] = String(qtN[qKeys[q]]);
        }
        var uN = CoreMemory.safeBookNames();
        var uKeys = Object.keys(uN);
        for (var u = 0; u < uKeys.length; u++) {
            if (CoreLang.hasHan(uKeys[u])) b.name[uKeys[u]] = String(uN[uKeys[u]]);
        }
        if (bId) {
            var mixin = CoreMemory.getDauNameMixin(bId, !!forceRefreshMixin);
            var mKeys = Object.keys(mixin);
            for (var m = 0; m < mKeys.length; m++) {
                if (!b.name[mKeys[m]]) b.name[mKeys[m]] = String(mixin[mKeys[m]]);
            }
        }

        // Compute deterministic hash identical to Dau plugin's docBang()
        var h = 0;
        var n = 0;
        var maps = [b.name, b.vp, b.nghia, b.chung];
        for (var j = 0; j < maps.length; j++) {
            var ks = Object.keys(maps[j]).sort();
            for (var x = 0; x < ks.length; x++) {
                n++;
                var str = j + ks[x] + "=" + maps[j][ks[x]];
                for (var c = 0; c < str.length; c++) h = (h * 31 + str.charCodeAt(c)) | 0;
            }
        }
        b.dau = "b1:" + n + ":" + h;
        return b;
    }

    function sendNameTable(b) {
        b.gioiThieu = bookIntro();
        return post("/name", b, 30000);
    }

    function migrateLegacyOnce() {
        try {
            if (CoreEnv.privGet("daChuyenNghia")) return;
            if (isLikelyDown()) return;
            var c = post("/cu", { a: 1 }, 1500);
            if (!c || !c.ok) return;
            if (c.chung && typeof c.chung === "object") CoreEnv.dbUpsertMap("", "nghia", c.chung);
            if (c.rieng && typeof c.rieng === "object") {
                var ids = Object.keys(c.rieng);
                for (var i = 0; i < ids.length; i++) {
                    CoreEnv.dbUpsertMap(ids[i], "nghia", c.rieng[ids[i]]);
                }
            }
            CoreEnv.privSet("daChuyenNghia", "1");
        } catch (e) {}
    }

    function lastPunct(str, pos, end) {
        for (var i = end - 1; i > pos; i--) {
            var ch = str.charAt(i);
            if (ch === "。" || ch === "！" || ch === "？" || ch === "；" || ch === "…" || ch === "」" || ch === "』" || ch === "”") {
                return i + 1;
            }
        }
        return -1;
    }

    // Offset-preserving deterministic splitter: NEVER trims, NEVER normalizes CRLF, NEVER splits surrogate pairs.
    function splitPreserveOffsets(raw, maxLen) {
        var lim = typeof maxLen === "number" && maxLen > 0 ? maxLen : CHUNK_MAX;
        var out = [];
        var pos = 0;
        var n = raw.length;
        while (pos < n) {
            if (n - pos <= lim) {
                out.push({ s: pos, e: n, sep: "" });
                break;
            }
            var end = pos + lim;
            var cut = raw.lastIndexOf("\n", end - 1);
            if (cut >= pos) {
                out.push({ s: pos, e: cut, sep: "\n" });
                pos = cut + 1;
                continue;
            }
            cut = lastPunct(raw, pos, end);
            if (cut <= pos) cut = end;
            // Avoid splitting UTF-16 surrogate pair
            var code = raw.charCodeAt(cut - 1);
            if (code >= 0xD800 && code <= 0xDBFF) cut--;
            if (cut <= pos) cut = Math.min(end + 1, n);
            out.push({ s: pos, e: cut, sep: "" });
            pos = cut;
        }
        return out;
    }

    function segsValid(raw, text, segs) {
        if (!Array.isArray(segs) || segs.length === 0) return true;
        var bad = 0;
        for (var i = 0; i < segs.length; i++) {
            var g = segs[i];
            if (!g || g.src_start < 0 || g.src_len < 0 || g.trans_start < 0 || g.trans_len < 0 ||
                g.src_start + g.src_len > raw.length || g.trans_start + g.trans_len > text.length) {
                bad++;
            }
        }
        return bad <= segs.length * 0.02;
    }

    function translateChunk(chunk, hoiBase, tableRef, timeoutMs) {
        var req = {
            text: chunk,
            bookId: hoiBase.bookId,
            dau: tableRef.dau,
            tenSach: hoiBase.tenSach,
            mucDem: hoiBase.mucDem,
            moHinh: hoiBase.moHinh,
            locRac: hoiBase.locRac
        };
        var j = post("/translate", req, timeoutMs);
        if (j && j.canName) {
            sendNameTable(tableRef);
            j = post("/translate", req, timeoutMs);
        }
        return j;
    }

    // Translate RAW text (preserves exact UTF-16 src_start/trans_start segments).
    function translate(rawText, opts, ctx) {
        var raw = String(rawText || "");
        if (!raw.trim()) return { ok: true, text: raw, segments: [] };
        var o = opts || {};
        var info = CoreEnv.getBookInfo();
        var bookId = o.bookId !== undefined ? String(o.bookId || "") : (info ? info.id : "");
        var tenSach = info ? info.title : "";
        var moHinh = o.profile === "co" || o.profile === "nay" ? o.profile : "";
        var table = buildNameTable(bookId, false);
        var hoiBase = {
            bookId: bookId,
            tenSach: tenSach,
            mucDem: cacheMb(),
            moHinh: moHinh,
            locRac: o.locRac !== undefined ? !!o.locRac : filterJunkFlag()
        };
        var perChunkMs = CoreCfg.cfgInt("dau_chunk_timeout_ms", 20000, 1000, 120000);
        var parts = splitPreserveOffsets(raw, CHUNK_MAX);
        var fullText = "";
        var allSegs = [];
        var hasAnySeg = false;

        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            var slice = raw.substring(p.s, p.e);
            var baseTrans = fullText.length;

            if (!slice.trim()) {
                fullText += slice + p.sep;
                continue;
            }
            var rem = CoreEnv.remainingMs(ctx);
            var tMs = Math.min(perChunkMs, rem > 1000 ? rem : perChunkMs);
            if (ctx && rem <= 500) {
                return { ok: false, kind: "transport", error: "Hết ngân sách thời gian khi dịch bằng Đậu." };
            }
            var j = translateChunk(slice, hoiBase, table, tMs);
            if (!j) return { ok: false, kind: "transport", error: OFFLINE_MSG };
            if (!j.ok || j.canName) {
                return { ok: false, kind: j.authError ? "auth" : "server", error: j.error || "Đậu không dịch được chương này." };
            }
            var partText = String(j.text || "");
            if (Array.isArray(j.noi) && j.noi.length > 0) {
                hasAnySeg = true;
                for (var s = 0; s < j.noi.length; s++) {
                    var k = j.noi[s];
                    if (!Array.isArray(k) || k.length < 5) continue;
                    allSegs.push({
                        src_start: Number(k[0]) + p.s,
                        src_len: Number(k[1]),
                        trans_start: Number(k[2]) + baseTrans,
                        trans_len: Number(k[3]),
                        type: k[4],
                        is_priv: false
                    });
                }
            }
            fullText += partText;
            if (p.sep) fullText += p.sep;
        }

        var valid = hasAnySeg && segsValid(raw, fullText, allSegs);
        return { ok: true, text: fullText, segments: valid ? allSegs : [] };
    }

    // Contextual Han repair via Dau: extract CHINESE source sentences (never mixed Vi-Han!),
    // batch into ONE /translate call, pull exact Vietnamese spans via segments.
    function repairHan(draft, src, ctx) {
        if (!CoreCfg.cfgBool("dau_assist_repair", true) || isLikelyDown()) return draft;
        var frags = CoreLang.collectHanRuns(draft, 40);
        if (frags.length === 0 || !CoreEnv.may(ctx, "dau_repair", 4000)) return draft;
        var srcStr = String(src || "");
        var lines = [];
        var where = {};
        var total = 0;

        for (var i = 0; i < frags.length; i++) {
            var f = frags[i];
            var p = srcStr.indexOf(f);
            if (p < 0) continue; // LLM-invented/Traditional char -> let QT handle
            var a = p;
            while (a > 0 && p - a < 120) {
                var ch = srcStr.charAt(a - 1);
                if (ch === "。" || ch === "！" || ch === "？" || ch === "；" || ch === "\n") break;
                a--;
            }
            var b = p + f.length;
            while (b < srcStr.length && b - p < 180) {
                var ce = srcStr.charAt(b);
                if (ce === "。" || ce === "！" || ce === "？" || ce === "；" || ce === "\n") {
                    if (ce !== "\n") b++;
                    break;
                }
                b++;
            }
            if (b - a > 240) { a = Math.max(a, p - 60); b = Math.min(b, p + f.length + 60); }
            var line = srcStr.substring(a, b).replace(/\r?\n/g, " ");
            if (total + line.length + 1 > CHUNK_MAX) break;
            where[f] = { li: lines.length, off: p - a, len: f.length };
            lines.push(line);
            total += line.length + 1;
        }
        if (lines.length === 0) return draft;
        var batch = lines.join("\n");
        var res = translate(batch, { locRac: false }, ctx);
        if (!res || !res.ok || !res.segments || res.segments.length === 0) return draft;

        var starts = [0];
        for (var k = 0; k < lines.length - 1; k++) starts.push(starts[k] + lines[k].length + 1);
        var rep = {};
        var wk = Object.keys(where);
        for (var w = 0; w < wk.length; w++) {
            var frag = wk[w];
            var meta = where[frag];
            var s0 = starts[meta.li] + meta.off;
            var s1 = s0 + meta.len;
            var t0 = -1;
            var t1 = -1;
            for (var j = 0; j < res.segments.length; j++) {
                var g = res.segments[j];
                if (g.src_start < s1 && g.src_start + g.src_len > s0) {
                    if (t0 < 0 || g.trans_start < t0) t0 = g.trans_start;
                    if (g.trans_start + g.trans_len > t1) t1 = g.trans_start + g.trans_len;
                }
            }
            if (t0 >= 0 && t1 > t0) {
                var val = res.text.substring(t0, t1).trim();
                if (val && !CoreLang.hasHan(val) && val.length <= meta.len * 12) {
                    rep[frag] = val;
                }
            }
        }
        return CoreLang.applyHanReplacements(draft, rep);
    }

    function tra(viet, timeoutMs) {
        if (isLikelyDown()) return null;
        return post("/tra", { text: String(viet || "") }, timeoutMs || 1500);
    }

    function detectGenre(bookId) {
        var bId = String(bookId || "");
        if (!bId || !CoreCfg.cfgBool("dau_auto_genre", true)) return "";
        var cached = CoreEnv.privGet(PRIV_GENRE + bId);
        if (cached === "co" || cached === "nay") return cached;
        if (isLikelyDown()) return "";
        var info = CoreEnv.getBookInfo();
        var j = post("/xem", { bookId: bId, tenSach: info ? info.title : "", mucDem: cacheMb() }, 1500);
        if (j && j.ok && j.moHinh) {
            var m = String(j.moHinh).toLowerCase();
            if (m.indexOf("hachimi") >= 0 || m === "co") {
                CoreEnv.privSet(PRIV_GENRE + bId, "co");
                return "co";
            }
            if (m.indexOf("moxhi") >= 0 || m === "nay") {
                CoreEnv.privSet(PRIV_GENRE + bId, "nay");
                return "nay";
            }
        }
        return "";
    }

    function formatBytesMb(n) {
        return (Number(n || 0) / 1000000).toFixed(1).replace(".", ",") + " MB";
    }

    return {
        OFFLINE_MSG: OFFLINE_MSG,
        CHUNK_MAX: CHUNK_MAX,
        post: post,
        buildNameTable: buildNameTable,
        sendNameTable: sendNameTable,
        migrateLegacyOnce: migrateLegacyOnce,
        splitPreserveOffsets: splitPreserveOffsets,
        segsValid: segsValid,
        translate: translate,
        repairHan: repairHan,
        tra: tra,
        detectGenre: detectGenre,
        formatBytesMb: formatBytesMb,
        isLikelyDown: isLikelyDown
    };
})();
