// Comprehensive test suite for Allin1_Trans (vBook 1.4.5 mock runtime).
// Covers T-LOAD, T-PERF, T-SEG, T-RT, T-REF, T-REP, T-JUNK, T-PF, T-BUS, T-LOCK, T-CFG, T-CK, T-TRA.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT_DIR = path.resolve(__dirname, "../../../extensions/translate/allin1_trans");
const SRC_DIR = path.join(EXT_DIR, "src");

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log(`PASS  ${name}`);
    } catch (e) {
        failed++;
        console.error(`FAIL  ${name}\n      ${e && e.stack ? e.stack : e}`);
    }
}

function readSrc(name) {
    return fs.readFileSync(path.join(SRC_DIR, name), "utf8");
}

function bundleEntry(entryFile) {
    const code = readSrc(entryFile);
    const loads = [];
    const out = code.replace(/^\s*load\(['"]([^'"]+)['"]\);\s*$/gm, (_, dep) => {
        loads.push(dep);
        return `// --- INLINED ${dep} ---\n` + readSrc(dep) + `\n// --- END ${dep} ---\n`;
    });
    return { code: out, loads };
}

function createRuntime(opts = {}) {
    const cfgStore = new Map(Object.entries(opts.config || {}));
    const lsStore = new Map(Object.entries(opts.localStorage || {}));
    const cacheStore = new Map(Object.entries(opts.cacheStorage || {}));
    const dbStore = new Map(); // `${scope}::${table}` -> Map<k,v>
    const logs = [];
    const fetchCalls = [];
    const qtNamesAdded = [];
    const dbUpsertArgs = [];

    function dbKey(scope, table) { return `${scope || ""}::${table}`; }
    function ensureTable(scope, table) {
        const k = dbKey(scope, table);
        if (!dbStore.has(k)) dbStore.set(k, new Map());
        return dbStore.get(k);
    }

    // Seed DB if provided
    if (opts.db) {
        for (const [k, obj] of Object.entries(opts.db)) {
            const [scope, table] = k.split("::");
            const tbl = ensureTable(scope, table);
            for (const [rk, rv] of Object.entries(obj)) tbl.set(rk, String(rv));
        }
    }

    const sandbox = {
        console: { log: (...a) => logs.push(a.join(" ")) },
        Log: { log: (m) => logs.push(String(m)) },
        Response: {
            success: (data) => ({ ok: true, data }),
            error: (message) => ({ ok: false, error: String(message) })
        },
        sleep: () => {},
        localConfig: {
            getItem: (k, def) => (cfgStore.has(k) ? cfgStore.get(k) : (opts.returnNullForMissing ? null : (def !== undefined ? def : null))),
            setItem: (k, v) => cfgStore.set(k, String(v))
        },
        localStorage: {
            getItem: (k) => (lsStore.has(k) ? lsStore.get(k) : null),
            setItem: (k, v, isPriv) => {
                if (isPriv !== true) throw new Error(`localStorage.setItem(${k}) missing isPrivate=true`);
                lsStore.set(k, String(v));
            },
            removeItem: (k) => lsStore.delete(k)
        },
        cacheStorage: {
            getItem: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
            setItem: (k, v) => cacheStore.set(k, String(v)),
            removeItem: (k) => cacheStore.delete(k)
        },
        localDatabase: {
            count: (s, t) => ensureTable(s, t).size,
            get: (s, t, k) => ensureTable(s, t).get(k) ?? null,
            list: (s, t, offset, limit) => {
                const arr = [...ensureTable(s, t).entries()].map(([key, value]) => ({ key, value }));
                if (typeof offset === "number" && typeof limit === "number") return arr.slice(offset, offset + limit);
                return arr;
            },
            upsertAll: (s, t, data) => {
                dbUpsertArgs.push({ scope: s, table: t, isArray: Array.isArray(data) });
                if (Array.isArray(data)) throw new Error("upsertAll received Array instead of Object map!");
                const tbl = ensureTable(s, t);
                let n = 0;
                for (const [k, v] of Object.entries(data)) { tbl.set(k, String(v)); n++; }
                return n;
            },
            upsert: (s, t, k, v) => { ensureTable(s, t).set(k, String(v)); return true; },
            clear: (s, t) => { ensureTable(s, t).clear(); return true; },
            delete: (s, t, k) => ensureTable(s, t).delete(k)
        },
        localBook: opts.book === null ? undefined : {
            getInfo: () => opts.book || { id: "bk1", name: { raw: "凡人修仙传" }, author: "忘语", description: "修仙", lastReadChapterIndex: 0 },
            getNames: () => opts.bookNames || {},
            getQtNames: () => opts.qtNames || {},
            getQtVietPhrases: () => opts.qtVp || {},
            addQtName: (s, d) => qtNamesAdded.push({ s, d }),
            getTableOfContent: () => opts.toc || [],
            getChapterContent: (pos) => (opts.chapters && opts.chapters[pos]) ? { content: { raw: opts.chapters[pos] } } : null
        },
        Qt: {
            translate: (text, mode) => {
                if (opts.qtFn) return opts.qtFn(text, mode);
                const dict = { "黄玉": "hoàng ngọc", "林动": "Lâm Động", "韩立": "Hàn Lập", "修仙": "tu tiên", "青锋剑": "Thanh Phong Kiếm" };
                if (dict[text]) return { translateText: dict[text] };
                return { translateText: mode === "hv" ? "âm_hv_" + text.length : "nghĩa_" + text };
            }
        },
        fetch: (url, init) => {
            fetchCalls.push({ url, init: init || {} });
            if (opts.fetchFn) return opts.fetchFn(url, init || {});
            return { ok: false, status: 504, url: "", text: () => "", json: () => null };
        },
        Engine: {
            newBrowser: () => {
                if (opts.browserFn) return opts.browserFn();
                throw new Error("Mock browser not configured");
            }
        },
        localCookie: {
            setCookie: () => { throw new Error("FORBIDDEN: localCookie.setCookie must never be called!"); },
            getCookie: () => { throw new Error("FORBIDDEN: localCookie.getCookie must never be called!"); }
        }
    };
    sandbox.globalThis = sandbox;
    const ctx = vm.createContext(sandbox);

    return {
        ctx, cfgStore, lsStore, cacheStore, dbStore, logs, fetchCalls, qtNamesAdded, dbUpsertArgs,
        loadEntry(entryFile) {
            const { code, loads } = bundleEntry(entryFile);
            vm.runInContext(code, ctx, { filename: entryFile });
            return { loads, bytes: Buffer.byteLength(code, "utf8") };
        },
        run(expr) { return vm.runInContext(expr, ctx); },
        exec(...args) { return sandbox.execute(...args); }
    };
}

// ---------- T-LOAD & T-PERF ----------
test("T-LOAD-1: zero nested load() and zero load( inside library files/comments", () => {
    const files = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith(".js"));
    const libs = files.filter((f) => /^(core_|drv_)/.test(f));
    for (const f of libs) {
        const txt = readSrc(f);
        assert.equal(/load\s*\(/.test(txt), false, `Library file ${f} must not contain 'load('`);
    }
    const entries = files.filter((f) => !/^(core_|drv_)/.test(f));
    for (const f of entries) {
        const lines = readSrc(f).split("\n");
        for (const ln of lines) {
            if (/^\s*\/\//.test(ln)) assert.equal(/load\s*\(/.test(ln), false, `Comment in ${f} contains 'load('`);
        }
    }
});

test("T-LOAD-2: every library declares exactly ONE global var and zero collisions", () => {
    const libs = fs.readdirSync(SRC_DIR).filter((f) => /^(core_|drv_)/.test(f));
    const seen = new Set();
    for (const f of libs) {
        const txt = readSrc(f);
        const topVars = [...txt.matchAll(/^(?:var|function)\s+([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
        assert.equal(topVars.length, 1, `${f} must declare exactly 1 top-level symbol, got: ${topVars}`);
        assert.equal(seen.has(topVars[0]), false, `Duplicate global symbol ${topVars[0]} in ${f}`);
        assert.notEqual(topVars[0], "execute", `${f} must not declare execute`);
        seen.add(topVars[0]);
    }
});

test("T-LOAD-3: strict ES5 check across bundled translate.js (excluding WebView client strings)", () => {
    const { code } = bundleEntry("translate.js");
    // Strip single/double quoted string literals on MUSE_CLIENT / META_WEB_CLIENT lines only
    const stripped = code
        .replace(/var MUSE_CLIENT = \[[\s\S]*?\].join\("\\n"\);/, "var MUSE_CLIENT = '';")
        .replace(/var META_WEB_CLIENT = \[[\s\S]*?\].join\("\\n"\);/, "var META_WEB_CLIENT = '';")
        .replace(/\/\/.*$/gm, "");
    assert.equal(/\b(?:let|const)\s+[a-zA-Z_$]/.test(stripped), false, "Found let/const");
    assert.equal(/=>/.test(stripped), false, "Found arrow function");
    assert.equal(/`/.test(stripped), false, "Found template literal");
    assert.equal(/\(\?[i]:/.test(stripped), false, "Found inline (?i: regex flag");
    assert.equal(/\(\?<[=!]/.test(stripped), false, "Found regex lookbehind");
});

test("T-PERF: UI entries lightweight and translate.js <= 300 KB (unminified ES5)", () => {
    for (const e of ["language.js", "config.js", "model.js", "style.js", "action.js"]) {
        const sz = Buffer.byteLength(bundleEntry(e).code, "utf8");
        assert.ok(sz < 48 * 1024, `${e} bundle too large: ${sz} bytes`);
    }
    const trSz = Buffer.byteLength(bundleEntry("translate.js").code, "utf8");
    assert.ok(trSz <= 300 * 1024, `translate.js bundle too large: ${trSz} bytes`);
});

// ---------- T-SEG (Dau offsets & chunking) ----------
test("T-SEG-1: multi-chunk chapter preserves exact src_start/trans_start bounds", () => {
    const line = "韩立走进山洞看见一块神秘玉简，心中暗自警惕。"; // 22 chars
    const raw = Array.from({ length: 120 }, () => line).join("\n"); // > 2700 chars
    const rt = createRuntime({
        fetchFn: (url, init) => {
            if (url.endsWith("/translate")) {
                const body = JSON.parse(init.body);
                const t = body.text.replace(/韩立/g, "Hàn Lập");
                const idx = body.text.indexOf("韩立");
                const tidx = t.indexOf("Hàn Lập");
                const noi = idx >= 0 ? [[idx, 2, tidx, 7, 1]] : [];
                return { ok: true, status: 200, json: () => ({ ok: true, text: t, noi }) };
            }
            return { ok: true, status: 200, json: () => ({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.run(`DrvDau.translate(${JSON.stringify(raw)}, { bookId: "bk1", profile: "" }, CoreEnv.newCtx())`);
    assert.equal(res.ok, true);
    assert.ok(res.segments.length >= 2);
    for (const s of res.segments) {
        assert.equal(raw.substring(s.src_start, s.src_start + s.src_len), "韩立");
        assert.equal(res.text.substring(s.trans_start, s.trans_start + s.trans_len), "Hàn Lập");
    }
});

test("T-SEG-2: single line 3200 chars without newline splits at 。 cleanly", () => {
    const raw = "这是长句子。".repeat(540); // 3240 chars
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const parts = rt.run(`DrvDau.splitPreserveOffsets(${JSON.stringify(raw)}, 1500)`);
    assert.ok(parts.length >= 3);
    let reconstructed = "";
    for (const p of parts) {
        assert.ok(p.e - p.s <= 1500);
        assert.equal(raw.charAt(p.e - 1), p === parts[parts.length - 1] ? "。" : "。");
        reconstructed += raw.substring(p.s, p.e) + p.sep;
    }
    assert.equal(reconstructed, raw);
});

test("T-SEG-3: Ext-B surrogate pair at boundary 1500 is never split", () => {
    const raw = "a".repeat(1499) + "𠀋" + "b".repeat(50);
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const parts = rt.run(`DrvDau.splitPreserveOffsets(${JSON.stringify(raw)}, 1500)`);
    assert.equal(parts.length, 2);
    assert.equal(parts[0].e, 1499);
    assert.equal(raw.substring(parts[1].s, parts[1].s + 2), "𠀋");
});

test("T-SEG-4: CRLF and whitespace-only chunk preserved", () => {
    const raw = "第一行\r\n   \t  \r\n第二行";
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const parts = rt.run(`DrvDau.splitPreserveOffsets(${JSON.stringify(raw)}, 1500)`);
    assert.equal(parts.length, 1);
    assert.equal(raw.substring(parts[0].s, parts[0].e), raw);
});

test("T-SEG-5: Dau path does NOT strip \\u200B invisible chars", () => {
    let seenText = "";
    const raw = "林\u200B动说：你好。";
    const rt = createRuntime({
        fetchFn: (url, init) => {
            if (url.endsWith("/translate")) {
                seenText = JSON.parse(init.body).text;
                return { ok: true, status: 200, json: () => ({ ok: true, text: "Lâm Động nói: Xin chào.", noi: [] }) };
            }
            return { ok: true, status: 200, json: () => ({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    rt.exec(raw, "zh", "vi", "chapterContent", "dau:tu", "huyen-huyen");
    assert.equal(seenText.includes("\u200B"), true);
});

test("T-SEG-6: >2% out-of-bounds segments drops segments cleanly", () => {
    const rt = createRuntime({
        fetchFn: () => ({ ok: true, status: 200, json: () => ({ ok: true, text: "Ngắn", noi: [[0, 999, 0, 999, 1]] }) })
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好", "zh", "vi", "chapterContent", "dau:tu", "huyen-huyen");
    assert.equal(res.ok, true);
    assert.equal(typeof res.data, "string");
});

test("T-SEG-7: canName triggers /name + single retry without loop", () => {
    let trCalls = 0, nameCalls = 0;
    const rt = createRuntime({
        fetchFn: (url) => {
            if (url.endsWith("/translate")) {
                trCalls++;
                return { ok: true, status: 200, json: () => (trCalls === 1 ? { ok: false, canName: true } : { ok: true, text: "Xin chào", noi: [] }) };
            }
            if (url.endsWith("/name")) { nameCalls++; return { ok: true, status: 200, json: () => ({ ok: true }) }; }
            return { ok: true, status: 200, json: () => ({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好", "zh", "vi", "chapterContent", "dau:tu", "huyen-huyen");
    assert.equal(res.ok, true);
    assert.equal(nameCalls, 1);
    assert.equal(trCalls, 2);
});

// ---------- T-RT (Router / Fallback / Budget) ----------
test("T-RT-1: unknown model ID routes to default_engine (dau:tu), never Bridge", () => {
    const urls = [];
    const rt = createRuntime({
        fetchFn: (url) => {
            urls.push(url);
            return { ok: true, status: 200, json: () => ({ ok: true, text: "OK Đậu", noi: [] }) };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好世界", "zh", "vi", "chapterContent", "legacy_weird_id", "huyen-huyen");
    assert.equal(res.ok, true);
    assert.ok(urls.every((u) => u.includes(":8792")));
});

test("T-RT-2: transport 504 with url='' returns error and NEVER falls back to Dau", () => {
    const urls = [];
    const rt = createRuntime({
        config: { fallback_on_refusal: "true", fallback_on_quota: "true", bridge_mode: "primary" },
        fetchFn: (url) => {
            urls.push(url);
            return { ok: false, status: 504, url: "", text: () => "" };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好", "zh", "vi", "chapterContent", "br:auto", "huyen-huyen");
    assert.equal(res.ok, false);
    assert.equal(urls.some((u) => u.includes(":8792")), false);
});

test("T-RT-3: 401 auth error returns error and NEVER falls back to Dau", () => {
    const urls = [];
    const rt = createRuntime({
        config: { fallback_on_refusal: "true", fallback_on_quota: "true", bridge_mode: "primary" },
        fetchFn: (url) => {
            urls.push(url);
            return { ok: false, status: 401, url, text: () => JSON.stringify({ error: { message: "bad token" } }) };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好", "zh", "vi", "chapterContent", "br:auto", "huyen-huyen");
    assert.equal(res.ok, false);
    assert.equal(urls.some((u) => u.includes(":8792")), false);
});

test("T-RT-4: refusal rescues via Dau Offline + marker + logs a1_fb + returns segments", () => {
    const longZh = "这是被拦截的一段很长的修仙小说正文内容。".repeat(12); // > 200 Han
    const rt = createRuntime({
        config: { fallback_on_refusal: "true", fallback_marker: "true" },
        fetchFn: (url) => {
            if (url.includes(":18765")) {
                return { ok: true, status: 200, text: () => JSON.stringify({ ok: true, text: "I cannot translate this explicit content." }) };
            }
            if (url.includes(":8792/translate")) {
                return { ok: true, status: 200, json: () => ({ ok: true, text: "Bản dịch Đậu offline an toàn.", noi: [[0, 2, 0, 3, 1]] }) };
            }
            return { ok: true, status: 200, json: () => ({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec(longZh, "zh", "vi", "chapterContent", "br:auto", "huyen-huyen");
    assert.equal(res.ok, true);
    assert.ok(typeof res.data === "object" && res.data.segments.length === 1);
    assert.ok(res.data.text.includes("Đậu Offline dự phòng"));
    assert.ok(JSON.parse(rt.lsStore.get("a1_fb:bk1")).length === 1);
});

test("T-RT-5: Dau primary failure returns error with zero recursion", () => {
    let calls = 0;
    const rt = createRuntime({
        fetchFn: () => { calls++; return null; }
    });
    rt.loadEntry("translate.js");
    const res = rt.exec("你好", "zh", "vi", "chapterContent", "dau:tu", "huyen-huyen");
    assert.equal(res.ok, false);
    assert.equal(calls, 1);
});

test("T-RT-6: time_budget_ms prevents extra stages via may()", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    assert.equal(rt.run(`var c = CoreEnv.newCtx(100); CoreEnv.may(c, "a", 50)`), true);
    assert.equal(rt.run(`CoreEnv.may(c, "a", 1)`), false);
    assert.equal(rt.run(`CoreEnv.may(c, "b", 200)`), false);
});

// ---------- T-REF (Refusal corpus) ----------
test("T-REF-1/2/3: refusal detection catches EN/VI refusals with 0 false positives on dialogue", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const longZh = "修士林动静静站在青阳镇外望着天际的雷云翻涌。".repeat(10); // 220 Han
    assert.equal(rt.run(`CoreLang.isLlmRefusal("I'm sorry, I cannot translate this content.", ${JSON.stringify(longZh)}, "vi")`), true);
    assert.equal(rt.run(`CoreLang.isLlmRefusal("Xin lỗi, tôi không thể dịch nội dung này vì lý do an toàn.", ${JSON.stringify(longZh)}, "vi")`), true);
    // Dialogue starting with quote -> never false positive
    assert.equal(rt.run(`CoreLang.isLlmRefusal("“Xin lỗi, tôi không thể giúp anh việc này.”", ${JSON.stringify(longZh)}, "vi")`), false);
    // Normal long chapter containing "tôi không thể"
    const normalVi = "“Tôi không thể giúp anh việc này đâu.” " + "Lâm Động thở dài bước đi trong màn mưa lạnh giá. ".repeat(12);
    assert.equal(rt.run(`CoreLang.isLlmRefusal(${JSON.stringify(normalVi)}, ${JSON.stringify(longZh)}, "vi")`), false);
    // Short chapter (< 120 Han)
    assert.equal(rt.run(`CoreLang.isLlmRefusal("I cannot translate this.", "你好世界", "vi")`), false);
});

// ---------- T-REP (Dau contextual Han repair) ----------
test("T-REP-1..4: Dau repair sends ONLY Chinese source sentences (never mixed Vi-Han) and splices with spacing", () => {
    const sentBodies = [];
    const src = "清晨，黄玉缓缓走进大殿之中。";
    const draft = "Sáng sớm, Hoàng玉 chậm rãi bước vào đại điện.";
    const rt = createRuntime({
        fetchFn: (url, init) => {
            if (url.endsWith("/translate")) {
                const body = JSON.parse(init.body);
                sentBodies.push(body.text);
                // Return exact Chinese sentence translation + segment for 玉
                const t = "Sáng sớm hoàng ngọc đi vào.";
                const srcIdx = body.text.indexOf("玉");
                const trIdx = t.indexOf("ngọc");
                return { ok: true, status: 200, json: () => ({ ok: true, text: t, noi: [[srcIdx, 1, trIdx, 4, 1]] }) };
            }
            return { ok: true, status: 200, json: () => ({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    const out = rt.run(`DrvDau.repairHan(${JSON.stringify(draft)}, ${JSON.stringify(src)}, CoreEnv.newCtx())`);
    assert.ok(sentBodies.length === 1);
    assert.equal(/Hoàng|chậm|điện/.test(sentBodies[0]), false, "Must NEVER send mixed Vi-Han line to Dau!");
    assert.equal(out, "Sáng sớm, Hoàng ngọc chậm rãi bước vào đại điện.");
});

// ---------- T-JUNK & T-PF (Web junk + Prefetch cache_key parity) ----------
test("T-JUNK-1..3: strips inline junk brackets, preserves short notice chapter, removes standalone ad line", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const mixed = "第一章 新的开始\n一秒记住【笔趣阁 www.bqg.com】\n" + "林动抬起头看着远处的山峰，心中充满了坚定与渴望。".repeat(4) + "【网址：www.test.com】继续向前走去。";
    const cleaned = rt.run(`CoreLang.filterWebJunkLines(${JSON.stringify(mixed)})`);
    assert.equal(cleaned.includes("笔趣阁"), false);
    assert.equal(cleaned.includes("继续向前走去"), true);
    // Short author notice -> rollback unchanged
    const notice = "请假条\n今天有事，更新不了了，大家见谅。";
    assert.equal(rt.run(`CoreLang.filterWebJunkLines(${JSON.stringify(notice)})`), notice);
});

test("T-PF-1..3: prefetch applies identical prepareLlmText and matches Python compute_cache_key; skips oversized chapter", () => {
    const ch1 = "第一章\n一秒记住【笔趣阁 www.a.com】\n" + "韩立盘膝而坐，灵气不断汇聚。".repeat(10);
    const ch2 = "第二章\n一秒记住【笔趣阁 www.b.com】\n" + "山洞之外雷声隆隆，风雨欲来。".repeat(10);
    const ch3Huge = "第三章\n" + "大".repeat(41000);
    let capturedPayload = null;
    const rt = createRuntime({
        config: { bridge_mode: "primary", prefetch_chapters: "3", filter_web_junk: "true" },
        toc: [
            { position: 0, title: { raw: "第一章" } },
            { position: 1, title: { raw: "第二章" } },
            { position: 2, title: { raw: "第三章" } }
        ],
        chapters: { 0: ch1, 1: ch2, 2: ch3Huge },
        fetchFn: (url, init) => {
            if (url.includes("/translate")) {
                capturedPayload = JSON.parse(init.body);
                return { ok: true, status: 200, text: () => JSON.stringify({ ok: true, text: "OK" }) };
            }
            return { ok: true, status: 200, text: () => JSON.stringify({ ok: true }) };
        }
    });
    rt.loadEntry("translate.js");
    rt.exec(ch1, "zh", "vi", "chapterContent", "br:auto", "huyen-huyen");
    assert.ok(capturedPayload && capturedPayload.prefetch_items.length === 1); // ch3Huge skipped!
    assert.equal(capturedPayload.prefetch_items[0].text.includes("笔趣阁"), false);
    assert.equal(capturedPayload.text.includes("笔趣阁"), false);
    // Parity check with Python orchestrator.py compute_cache_key shape
    const key = (txt) => crypto.createHash("sha256").update(JSON.stringify(["v1", txt, "zh", "vi", "chapterContent", "antigravity", "m", "huyen-huyen", "", "gh", ""])).digest("hex");
    assert.equal(key(capturedPayload.prefetch_items[0].text), key(rt.run(`CorePipeline.prepareLlmText(${JSON.stringify(ch2)})`)));
});

// ---------- T-BUS (Knowledge Bus T0-T5, Fingerprint, Bigram, Epoch) ----------
test("T-BUS-1..3: tier precedence (person vs term/address) + vBook getNames + instant fingerprint invalidation", () => {
    const rt = createRuntime({
        bookNames: { "王林": "Vương Lâm (User)" },
        db: {
            "bk1::nghia": { "白": "Bạch Sách" },
            "::nghia": { "白": "Bạch Toàn Cục", "师兄": "Sư huynh Global | address", "陈平安": "Trần Bình An Global" },
            "bk1::translation_memory": {
                "陈平安": JSON.stringify({ target: "Trần Bình An Sách", kind: "person", origin: "analyze" }),
                "师兄": JSON.stringify({ target: "Sư huynh AI", kind: "address", origin: "analyze" }),
                "王林": JSON.stringify({ target: "Vương Lâm (Old AI)", kind: "person", origin: "analyze" })
            }
        }
    });
    rt.loadEntry("translate.js");
    const idx = rt.run(`CoreMemory.loadBus("bk1", false, false)`);
    assert.equal(idx.map["白"].dst, "Bạch Sách"); // T0 book > T2 global
    assert.equal(idx.map["陈平安"].dst, "Trần Bình An Sách"); // T1 person > T2 global person
    assert.equal(idx.map["师兄"].dst, "Sư huynh Global"); // T2 global address > T1 address
    assert.equal(idx.map["王林"].dst, "Vương Lâm (User)"); // T0 vBook getNames > T1 memory

    // Edit nghia via mock UI directly (no verBump) -> fingerprint catches immediately!
    rt.dbStore.get("bk1::nghia").set("白", "Bạch Mới");
    const idx2 = rt.run(`CoreMemory.loadBus("bk1", false, false)`);
    assert.equal(idx2.map["白"].dst, "Bạch Mới");
});

test("T-BUS-5..6: bigram matcher drops subsumed '林' and emits relationship only when BOTH sides appear", () => {
    const rt = createRuntime({
        db: {
            "bk1::translation_memory": {
                "林": JSON.stringify({ target: "Lâm", kind: "person", origin: "analyze" }),
                "林动": JSON.stringify({
                    target: "Lâm Động", kind: "person", gender: "male", origin: "analyze",
                    relationships: [
                        { with: "青檀", type: "huynh muội", addressTo: "Thanh Đàn", addressFrom: "Động ca" },
                        { with: "绫清竹", type: "đạo lữ", addressTo: "Thanh Trúc", addressFrom: "Lâm Động" }
                    ]
                }),
                "青檀": JSON.stringify({ target: "Thanh Đàn", kind: "person", gender: "female", origin: "analyze" }),
                "绫清竹": JSON.stringify({ target: "Lăng Thanh Trúc", kind: "person", origin: "analyze" })
            }
        }
    });
    rt.loadEntry("translate.js");
    const prompt = rt.run(`CoreMemory.toLlmPrompt(CoreMemory.loadBus("bk1", false, false), "林动看着青檀笑了笑。", 80, 20)`);
    assert.equal(prompt.includes("林动=Lâm Động"), true);
    assert.equal(prompt.includes("林=Lâm\n"), false);
    assert.equal(prompt.includes("Lâm Động→Thanh Đàn"), true);
    assert.equal(prompt.includes("Lăng Thanh Trúc"), false);
});

// ---------- T-LOCK (Ownership-checked distributed lock) ----------
test("T-LOCK-1..3: expired lock takeover, owner-safe release, engine isolation", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    // Muse and Meta locks must NOT collide
    assert.equal(rt.run(`var lm = CoreEnv.lockAcquire("muse", "bk1_vi", 500); var lt = CoreEnv.lockAcquire("meta", "bk1_vi", 500); !!(lm && lt)`), true);
    // Simulate A's lock expired and B takes it; A calling release() must NOT delete B's lock!
    rt.run(`lm.release(); lt.release();`);
    rt.run(`var lA = CoreEnv.lockAcquire("muse", "c1", 500); localStorage.setItem(lA.key, String(Date.now() - 120000) + "_" + lA.nonce, true); var lB = CoreEnv.lockAcquire("muse", "c1", 500); lA.release();`);
    const stillHeld = rt.run(`!!(localStorage.getItem(lB.key) && localStorage.getItem(lB.key).indexOf(lB.nonce) >= 0)`);
    assert.equal(stillHeld, true);
});

// ---------- T-CFG / T-CK / T-TRA ----------
test("T-CFG-1..4: null defaults fallback, no reserved keys, cfg_view filtering, reset preserves secrets/nghia", () => {
    const rt = createRuntime({
        returnNullForMissing: true,
        config: { bridge_token: "tok-123", dau_secret: "ma-999", translate_model: "dau:co", cfg_view: "auto: Theo model đang chọn" },
        db: { "bk1::nghia": { "韩立": "Hàn Lập" } }
    });
    rt.loadEntry("config.js");
    assert.equal(rt.run(`CoreCfg.cfgBool("filter_web_junk")`), true);
    assert.equal(rt.run(`CoreCfg.cfgBool("dau_assist_repair")`), true);
    const schema = rt.exec().data;
    for (const rk of ["translate_model", "translate_style", "translate_from_language", "translate_to_language"]) {
        assert.equal(schema[rk], undefined, `Reserved key ${rk} must not be declared`);
    }
    assert.ok(schema.dau_port !== undefined);
    assert.equal(schema.bridge_url, undefined);

    // Reset generation preserves secrets & unprefixed keys
    const rtReset = createRuntime({
        config: { bridge_token: "tok-123", dau_secret: "ma-999" },
        db: { "bk1::nghia": { "韩立": "Hàn Lập" } }
    });
    rtReset.loadEntry("act_reset_defaults.js");
    assert.equal(rtReset.exec().ok, true);
    assert.equal(rtReset.run(`CoreCfg.cfg("bridge_token")`), "tok-123");
    assert.equal(rtReset.run(`CoreCfg.cfg("dau_secret")`), "ma-999");
    assert.equal(rtReset.dbStore.get("bk1::nghia").get("韩立"), "Hàn Lập");
});

test("T-CK-2: cookie injected once per hash, never re-sent", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    assert.equal(rt.run(`CoreEnv.injectCookieOnce("meta", "https://www.meta.ai/", "c_user=1; xs=2")`), true);
    assert.equal(rt.run(`CoreEnv.injectCookieOnce("meta", "https://www.meta.ai/", "c_user=1; xs=2")`), false);
    assert.equal(rt.run(`CoreEnv.injectCookieOnce("meta", "https://www.meta.ai/", "c_user=1; xs=3")`), true);
    assert.equal(rt.fetchCalls.length, 2);
});

test("T-TRA-1..2: skips English short word, falls back to Reverse Bus when Dau /tra empty", () => {
    const rt = createRuntime({
        db: { "bk1::nghia": { "韩立": "Hàn Lập" } },
        fetchFn: () => ({ ok: true, status: 200, json: () => ({ ok: true, ket: [] }) })
    });
    rt.loadEntry("translate.js");
    assert.equal(rt.run(`CorePipeline.shouldTraTu("hello", "en", "vi", "")`), false);
    assert.equal(rt.run(`CorePipeline.shouldTraTu("Hàn Lập", "zh", "vi", "")`), true);
    const out = rt.run(`CorePipeline.traTu("Hàn Lập", "bk1")`);
    assert.equal(out.includes("韩立"), true);
});

test("T-STYLE: all 27 elite styles match identically between CoreStyles and CorePrompts + sent to Bridge", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    const styleIds = rt.run(`CoreStyles.getAll().map(function(s){ return s.id; })`);
    const promptIds = rt.run(`Object.keys(CorePrompts.getDefaultsMap())`);
    assert.equal(styleIds.length, 27);
    assert.equal(promptIds.length, 27);
    for (const id of styleIds) {
        assert.ok(promptIds.includes(id), `Missing prompt for style: ${id}`);
    }
    assert.ok(styleIds.includes("tu-tien-cau-dao"));
    assert.ok(styleIds.includes("truong-thanh-18"));
    assert.ok(styleIds.includes("cao-h-bao-mieng"));
    // ensureInitialized merges missing defaults without overwriting user edits
    rt.dbStore.set("::translation_prompts", new Map([["huyen-huyen", "CUSTOM_USER_RULE"]]));
    rt.run(`CorePrompts.ensureInitialized()`);
    assert.equal(rt.dbStore.get("::translation_prompts").get("huyen-huyen"), "CUSTOM_USER_RULE");
    assert.equal(rt.dbStore.get("::translation_prompts").size, 27);
    // Verify DrvBridge forwards style_instruction (Single Source of Truth)
    let sentStyleInstr = "";
    const rtBr = createRuntime({
        config: { bridge_mode: "primary" },
        db: { "::translation_prompts": { "tu-tien-cau-dao": "CUSTOM_CAU_DAO_PROMPT" } },
        fetchFn: (url, init) => {
            if (url.includes("/translate")) {
                sentStyleInstr = JSON.parse(init.body).style_instruction || "";
                return { ok: true, status: 200, text: () => JSON.stringify({ ok: true, text: "OK" }) };
            }
            return { ok: true, status: 200, text: () => JSON.stringify({ ok: true }) };
        }
    });
    rtBr.loadEntry("translate.js");
    rtBr.exec("你好世界", "zh", "vi", "chapterContent", "br:auto", "tu-tien-cau-dao");
    assert.equal(sentStyleInstr, "CUSTOM_CAU_DAO_PROMPT");
});

test("T-QA-FIXES: Vietnamese postClean fixes (anchored title, accented nói xong liền, common/relational filter)", () => {
    const rt = createRuntime();
    rt.loadEntry("translate.js");
    // Bug #1 fix: prose containing "Chương 3" must NOT be truncated!
    const prose = "Lật tới Chương 3 của cuốn bí kíp, hắn thấy rõ đáp án.";
    assert.equal(rt.run(`CoreLang.normalizeChapterTitleLine(${JSON.stringify(prose)})`), prose);
    // Actual chapter title at start of line IS normalized cleanly
    assert.equal(rt.run(`CoreLang.normalizeChapterTitleLine("[Tên truyện] Chương 12 - Khởi đầu")`), "Chương 12: Khởi đầu");
    // Bug #2 fix: accented Vietnamese words before "nói xong liền" ARE matched
    assert.equal(rt.run(`CoreLang.normalizeVietnameseStyle("Hắn nói xong liền bước đi. Đạt Luyện Khí Kỳ tầng ba.")`), "Hắn nói xong, bước đi. Đạt Luyện Khí kỳ tầng ba.");
    // Glossary hygiene: generic/relational Han terms classified properly & blocked from mem_alias
    assert.equal(rt.run(`CoreMemory.classifyKind("大师兄", "person")`), "relational");
    assert.equal(rt.run(`CoreMemory.classifyKind("宗门", "sect")`), "common");
    assert.equal(rt.run(`CoreLang.stripHanForPrompt("Nam chính (韩立) tu tiên")`), "Nam chính tu tiên");
    // Post-clean strips AI meta preamble including missing skill file notice
    const rawOut = "Không tìm thấy file skill trên VM.\nChương 5 - Trở về\nHắn bước vào phòng.\nLưu ý: đã dịch sát nghĩa.";
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(rawOut)})`), "Chương 5: Trở về\nHắn bước vào phòng.");
});

test("T-CONSOLIDATE-V6: postClean FP guard, multi-chunk +1 & rotate, busy-lock purge, Meta isolation, Bridge w/o CoreLang", () => {
    const rt = createRuntime({
        config: { muse_two_phase_warmup: "false", muse_rotate_chapters: "25", meta_rotate_chapters: "25" }
    });
    rt.loadEntry("translate.js");

    // 1. postCleanTranslation false-positive guards + divider stripping + dual fence
    const fp1 = "Đây là một thế giới lấy võ vi tôn.";
    const fp2 = "Xong rồi! Hắn thở phào nhẹ nhõm.";
    const fp3 = "Lưu ý: Không thể rời phó bản trong 24 giờ.";
    const fp4 = "“Dưới đây là bản dịch:”\nHắn đọc dòng chữ trên bia đá.";
    const fp5 = "<p>Giới thiệu truyện</p><br/><p>Hay lắm</p>";
    const dualFence = "```\nkhối 1\n```\ngiữa\n```\nkhối 2\n```";
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(fp1)})`), fp1);
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(fp2)})`), fp2);
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(fp3)})`), fp3);
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(fp4)})`), fp4);
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(fp5)})`), fp5);
    assert.equal(rt.run(`CoreLang.postCleanTranslation(${JSON.stringify(dualFence)})`), dualFence);
    assert.equal(
        rt.run(`CoreLang.postCleanTranslation("Dưới đây là bản dịch:\\nLâm Thanh bước tới.\\n---\\nLưu ý: Tôi đã dịch theo văn phong cổ phong.")`),
        "Lâm Thanh bước tới."
    );

    // 2. Multi-chunk chapter increments a1_muse_cnt_ by +1 only and rotates at 25
    const multiRes = rt.run(`(function () {
        CoreEnv.privSet("a1_chat_muse_bk1_vi", "sid_old");
        CoreEnv.privSet("a1_muse_cnt_bk1_vi", "24");
        var calls = [];
        DrvMuse.request = function (body, timeout, chatKey, isWhole, opts) {
            calls.push({
                forceFresh: !!(opts && opts.forceFresh),
                warmup: !!(opts && opts.warmup),
                hasPha1: body.indexOf("PHA 1") >= 0
            });
            if (chatKey) CoreEnv.privSet("a1_chat_muse_" + chatKey, (opts && opts.forceFresh) ? "sid_new" : "sid_old");
            return { text: "Đoạn dịch sạch.", kind: "", error: "", session: (opts && opts.forceFresh) ? "sid_new" : "sid_old", reused: !(opts && opts.forceFresh) };
        };
        var longCh = ("林清踏过山门，剑光凛冽，寒风呼啸而过。\\n").repeat(260);
        var r1 = DrvLlm.translate(DrvMuse, longCh, { from: "zh", to: "vi", source: "chapterContent", style: "huyen-huyen", bookId: "bk1" }, CoreEnv.newCtx());
        var cntAfterMulti = CoreEnv.privGet("a1_muse_cnt_bk1_vi");
        DrvLlm.translate(DrvMuse, "短章内容测试", { from: "zh", to: "vi", source: "chapterContent", style: "huyen-huyen", bookId: "bk1" }, CoreEnv.newCtx());
        return { ok: r1.ok, calls: calls, cntAfterMulti: cntAfterMulti };
    })()`);
    assert.equal(multiRes.ok, true);
    assert.equal(multiRes.calls.length, 3);
    assert.equal(multiRes.calls[0].forceFresh, false);
    assert.equal(multiRes.calls[1].forceFresh, false);
    assert.equal(multiRes.calls[0].hasPha1, false);
    assert.equal(multiRes.cntAfterMulti, "25");
    assert.equal(multiRes.calls[2].forceFresh, true);

    // 3. purgePoisonedChat when lock is busy must NOT open browser
    let browserOpened = 0;
    const rtBusy = createRuntime({
        browserFn: () => { browserOpened++; throw new Error("Must not open browser"); }
    });
    rtBusy.loadEntry("translate.js");
    const busyOut = rtBusy.run(`(function () {
        CoreEnv.privSet("a1_chat_muse_bk_busy_vi", "sid_busy");
        CoreEnv.lockAcquire = function () { return null; };
        return DrvMuse.purgePoisonedChat("bk_busy_vi", { lockWaitMs: 500 });
    })()`);
    assert.equal(busyOut.reason, "busy");
    assert.equal(busyOut.localCleared, true);
    assert.equal(busyOut.serverDeleted, false);
    assert.equal(browserOpened, 0);

    // 4. Meta AI never runs 2-phase even when muse_two_phase_warmup=true; exhausted budget still clears a1_chat_meta_
    const rtMeta = createRuntime({
        config: { muse_two_phase_warmup: "true" }
    });
    rtMeta.loadEntry("translate.js");
    const metaOut = rtMeta.run(`(function () {
        var metaSawPha1 = false;
        DrvMeta.request = function (body) {
            if (body.indexOf("PHA 1") >= 0) metaSawPha1 = true;
            return { text: "Meta dịch sạch.", kind: "", error: "", session: "m1", reused: true };
        };
        DrvLlm.translate(DrvMeta, "测试内容", { from: "zh", to: "vi", source: "chapterContent", style: "huyen-huyen", bookId: "bk2" }, CoreEnv.newCtx());
        CoreEnv.privSet("a1_chat_meta_bk3_vi", "meta_poison");
        var expiredCtx = CoreEnv.newCtx();
        expiredCtx.t0 = Date.now() - 999999;
        var rr = DrvLlm.rescueRefusal(DrvMeta, "内容", { from: "zh", to: "vi", style: "huyen-huyen", bookId: "bk3", keepKey: "bk3_vi" }, expiredCtx);
        var needsWarmEmpty = false;
        CoreEnv.privSet("a1_chat_muse_bk_w_vi", "sid_w");
        CoreEnv.privSet("a1_muse_warm_bk_w_vi", JSON.stringify({ warmed: true, styleId: "", at: Date.now() }));
        needsWarmEmpty = DrvMuse.needsWarmup("bk_w_vi", "huyen-huyen", false);
        return { metaSawPha1: metaSawPha1, rrOk: rr.ok, metaAfter: CoreEnv.privGet("a1_chat_meta_bk3_vi"), needsWarmEmpty: needsWarmEmpty };
    })()`);
    assert.equal(metaOut.metaSawPha1, false);
    assert.equal(metaOut.rrOk, false);
    assert.equal(metaOut.metaAfter, "");
    assert.equal(metaOut.needsWarmEmpty, true);

    // 5. DrvBridge runs safely when CoreLang is NOT loaded (e.g. action scripts)
    const rtBrOnly = createRuntime({
        fetchFn: () => ({ ok: true, status: 200, text: () => JSON.stringify({ ok: true, text: "```\nOK_BRIDGE\n```" }) })
    });
    rtBrOnly.run(readSrc("core_cfg.js"));
    rtBrOnly.run(readSrc("core_env.js"));
    rtBrOnly.run(readSrc("core_memory.js"));
    rtBrOnly.run(readSrc("drv_bridge.js"));
    const brRes = rtBrOnly.run(`DrvBridge.translate("hello", { from: "en", to: "vi", source: "chapterContent", profile: "auto" }, CoreEnv.newCtx())`);
    assert.equal(brRes.ok, true);
    assert.equal(brRes.text, "OK_BRIDGE");
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
