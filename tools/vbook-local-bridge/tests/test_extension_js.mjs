import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const EXT_DIR = path.resolve(__dirname, "..", "..", "..", "extensions", "translate", "local_bridge");
const SRC_DIR = path.join(EXT_DIR, "src");

const LOAD_RE = /^\s*load\(\s*['"]([^'"]+)['"]\s*\)\s*;?\s*$/gm;

function expandLoads(scriptName) {
  const filePath = path.join(SRC_DIR, scriptName);
  const content = fs.readFileSync(filePath, "utf8");
  return content.replace(LOAD_RE, (_, inc) => {
    const incPath = path.join(SRC_DIR, inc);
    assert.ok(fs.existsSync(incPath), `Missing load target: ${inc}`);
    const incText = fs.readFileSync(incPath, "utf8");
    assert.ok(!LOAD_RE.test(incText), `Nested load() not allowed in ${inc}`);
    LOAD_RE.lastIndex = 0;
    return incText;
  });
}

function makeSyncFetch() {
  return function syncFetch(url, opts = {}) {
    const method = (opts.method || "GET").toUpperCase();
    const headers = opts.headers || {};
    const body = opts.body !== undefined ? String(opts.body) : null;
    const timeoutSec = Math.max(2, Math.ceil((opts.timeout || 15000) / 1000));

    const args = ["-sS", "--max-time", String(timeoutSec), "-X", method, "-w", "\n%{http_code}"];
    for (const [k, v] of Object.entries(headers)) {
      args.push("-H", `${k}: ${v}`);
    }
    if (body !== null) {
      args.push("--data-binary", "@-");
    }
    args.push(url);

    try {
      const stdout = execFileSync("curl", args, {
        input: body !== null ? body : undefined,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
      const idx = stdout.lastIndexOf("\n");
      const textBody = idx >= 0 ? stdout.slice(0, idx) : stdout;
      const code = idx >= 0 ? parseInt(stdout.slice(idx + 1).trim(), 10) : 0;
      const ok = code >= 200 && code < 300;
      return {
        ok,
        status: code,
        text: () => textBody,
        json: () => JSON.parse(textBody),
      };
    } catch {
      // Simulate vBook fetch() behavior: never throw on network error/refused -> return 504
      return {
        ok: false,
        status: 504,
        text: () => "",
        json: () => {
          throw new SyntaxError("Unexpected end of JSON input");
        },
      };
    }
  };
}

function makeMockLocalDatabase(initial = {}) {
  const tables = new Map();
  function getTable(bookId, table) {
    const id = `${bookId || ""}::${table}`;
    if (!tables.has(id)) {
      tables.set(id, new Map());
    }
    return tables.get(id);
  }
  for (const [key, mapObj] of Object.entries(initial)) {
    tables.set(key, new Map(Object.entries(mapObj)));
  }
  return {
    list: (bookId, table) => {
      const t = getTable(bookId, table);
      return Array.from(t.entries()).map(([key, value]) => ({
        key,
        value,
        createAt: 1730000000000,
        updateAt: 1730000000000,
      }));
    },
    get: (bookId, table, key) => {
      const t = getTable(bookId, table);
      return t.has(key) ? t.get(key) : null;
    },
    upsert: (bookId, table, key, value) => {
      if (!table || !key) return false;
      getTable(bookId, table).set(String(key), String(value));
      return true;
    },
    upsertAll: (bookId, table, rows) => {
      const t = getTable(bookId, table);
      let count = 0;
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (r && r.key) {
            t.set(String(r.key), String(r.value));
            count += 1;
          }
        }
      } else if (rows && typeof rows === "object") {
        for (const [k, v] of Object.entries(rows)) {
          t.set(String(k), String(v));
          count += 1;
        }
      }
      return count;
    },
    clear: (bookId, table) => {
      getTable(bookId, table).clear();
    },
  };
}

function runScript(scriptName, args = [], envOverrides = {}) {
  const logs = [];
  const configMap = new Map(Object.entries(envOverrides.config || {}));
  const localDatabase = envOverrides.localDatabase || makeMockLocalDatabase();

  const sandbox = {
    Response: {
      success: (data) => ({ ok: true, data }),
      error: (msg) => ({ ok: false, error: msg }),
    },
    fetch: envOverrides.fetch || makeSyncFetch(),
    localConfig: {
      getItem: (key, fallback) => (configMap.has(key) ? configMap.get(key) : fallback),
    },
    localBook: envOverrides.localBook === undefined ? null : envOverrides.localBook,
    localDatabase,
    Qt: envOverrides.Qt || {
      translate: (text, _mode, opts) =>
        opts && opts.chapter_name ? "Chuong 1 So nhap That Huyen Mon" : "Ban dich QT",
    },
    Console: { log: (m) => logs.push(String(m)) },
    Log: {
      log: (m) => logs.push(String(m)),
      d: (m) => logs.push(String(m)),
    },
    Date,
    JSON,
    Math,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    parseInt,
    isNaN,
    encodeURIComponent,
  };

  const expanded = expandLoads(scriptName);
  const ctx = vm.createContext(sandbox);
  vm.runInContext(expanded, ctx, { filename: scriptName });
  const result = ctx.execute.apply(null, args);
  return { result, logs };
}

async function startTempBridge() {
  const py = spawn(
    "python3",
    [
      "-u",
      "-c",
      `
import tempfile
from pathlib import Path
from bridge.config import load_config
from bridge.server import create_server
tmp = tempfile.TemporaryDirectory()
cfg = load_config(port=0, db_path=str(Path(tmp.name)/"bridge.db"))
cfg.raw["translation"]["default_profile"] = "mock"
cfg.raw["translation"]["profiler_profile"] = "mock"
srv = create_server(cfg, host="127.0.0.1", port=0)
print("READY:" + str(srv.server_address[1]), flush=True)
try:
    srv.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    srv.server_close()
    srv.storage.close()
    tmp.cleanup()
`,
    ],
    { cwd: ROOT_DIR, stdio: ["ignore", "pipe", "pipe"] }
  );

  const port = await new Promise((resolve, reject) => {
    let buf = "";
    let errBuf = "";
    const timer = setTimeout(() => reject(new Error("Bridge startup timeout: " + errBuf)), 8000);
    py.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      const m = buf.match(/READY:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(parseInt(m[1], 10));
      }
    });
    py.stderr.on("data", (chunk) => {
      errBuf += chunk.toString("utf8");
    });
    py.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Bridge exited early (${code}): ${errBuf}`));
    });
  });

  return { proc: py, url: `http://127.0.0.1:${port}` };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

async function main() {
  // 1. Validate plugin.json
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "plugin.json"), "utf8"));
  check("plugin.json manifest schema v7+", () => {
    assert.equal(manifest.metadata.type, "translate");
    assert.ok(manifest.metadata.version >= 7, "expected version >= 7");
    assert.equal(manifest.metadata.regexp, "");
    assert.equal(manifest.config.support_auto_detect, true);
    assert.equal(typeof manifest.config.max_line, "number");
    assert.equal(typeof manifest.config.max_length, "number");
    for (const [role, fname] of Object.entries(manifest.script)) {
      assert.ok(fs.existsSync(path.join(SRC_DIR, fname)), `Missing ${role}: ${fname}`);
    }
  });

  // 2. Syntax check all expanded scripts via node --check
  const jsFiles = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith(".js")).sort();
  check("JS syntax check (expanded load())", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vbook_node_check_"));
    try {
      for (const jf of jsFiles) {
        const out = path.join(tmpDir, jf);
        fs.writeFileSync(out, expandLoads(jf), "utf8");
        execFileSync(process.execPath, ["--check", out], { stdio: "pipe" });
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // 3. Offline behavior tests
  const offlineUrl = "http://127.0.0.1:19999";
  check("language.js returns zh-CN, vi, vi-convert", () => {
    const { result } = runScript("language.js");
    assert.equal(result.ok, true);
    assert.ok(result.data.some((l) => l.id === "zh-CN"));
    assert.ok(result.data.some((l) => l.id === "vi"));
    assert.ok(result.data.some((l) => l.id === "vi-convert" && l.type === "from"));
  });

  check("model.js falls back with antigravity-lite when bridge offline", () => {
    const { result } = runScript("model.js", [], {
      config: { bridge_url: offlineUrl, local_bridge_url: offlineUrl },
      fetch: makeSyncFetch(),
    });
    assert.equal(result.ok, true);
    assert.ok(result.data.length >= 6);
    assert.ok(result.data.some((m) => m.id === "auto"));
    assert.ok(result.data.some((m) => m.id === "antigravity-lite"));
  });

  check("config.js returns Object map with dual-bridge, profiler settings & book note", () => {
    const noBook = runScript("config.js", [], { localBook: null }).result;
    assert.equal(noBook.ok, true);
    assert.equal(Array.isArray(noBook.data), false);
    assert.equal(typeof noBook.data, "object");
    assert.equal(noBook.data.bridge_mode.default, "auto_failover");
    assert.deepEqual([...noBook.data.bridge_mode.values], ["auto_failover", "primary", "local"]);
    assert.ok(noBook.data.prefetch_chapters);
    assert.equal(noBook.data.prefetch_chapters.default, "3");
    assert.deepEqual([...noBook.data.prefetch_chapters.values], ["0", "1", "2", "3", "5"]);
    assert.ok(noBook.data.bridge_url);
    assert.ok(noBook.data.bridge_token);
    assert.ok(noBook.data.local_bridge_url);
    assert.ok(noBook.data.local_bridge_token);
    assert.ok(noBook.data.use_book_profile);
    assert.ok(noBook.data.profile_builder_model);
    assert.ok(noBook.data.rolling_glossary_model);
    assert.equal(noBook.data.rolling_glossary_model.default, "antigravity-flash");
    assert.equal(noBook.data.bridge_book_profile.mode, "database");
    assert.equal(noBook.data.bridge_glossary.mode, "database");
    assert.ok(!Object.keys(noBook.data).some((k) => k.startsWith("custom_note_book_")));

    const withBook = runScript("config.js", [], {
      localBook: {
        getInfo: () => ({
          id: "b123",
          name: { raw: "凡人修仙传" },
          author: { raw: "忘语" },
        }),
      },
    }).result;
    assert.equal(withBook.ok, true);
    assert.ok(Object.keys(withBook.data).some((k) => k.startsWith("custom_note_book_")));
    const noteEntry = Object.entries(withBook.data).find(([k]) => k.startsWith("custom_note_book_"))[1];
    assert.ok(noteEntry.title.includes("凡人修仙传"));
  });

  check("action.js returns Object map with profiler actions based on localBook", () => {
    const noBook = runScript("action.js", [], { localBook: null }).result;
    assert.equal(Array.isArray(noBook.data), false);
    assert.deepEqual(Object.keys(noBook.data), ["check_health"]);

    const withBook = runScript("action.js", [], {
      localBook: { getInfo: () => ({ id: "b123", name: { raw: "Phàm Nhân" } }) },
    }).result;
    assert.equal(Array.isArray(withBook.data), false);
    assert.ok(withBook.data.check_health);
    assert.ok(withBook.data.build_book_profile);
    assert.ok(withBook.data.update_rolling_glossary);
    assert.ok(withBook.data.view_book_profile);
    assert.ok(withBook.data.sync_book_glossary);
    assert.ok(withBook.data.clear_book_cache);
  });

  check("translate.js returns Vietnamese error on primary mode when primary offline", () => {
    const { result } = runScript(
      "translate.js",
      ["韩立抬头望向山门。", "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"],
      {
        config: {
          bridge_mode: "primary",
          bridge_url: offlineUrl,
          local_bridge_url: "http://127.0.0.1:18888",
          fallback_qt_on_error: "false",
        },
        fetch: () => ({ ok: false, status: 504, text: () => "" }),
      }
    );
    assert.equal(result.ok, false);
    assert.ok(result.error.includes("Không kết nối được Local Bridge"));
  });

  check("translate.js uses Qt offline fast path for TOC even with leftover Han char", () => {
    let fetchCalled = false;
    const { result } = runScript(
      "translate.js",
      ["第一章 初入七玄门", "zh-CN", "vi", "tableOfContent", "mock", "huyen-huyen"],
      {
        config: { translate_toc_via_bridge: "false" },
        Qt: {
          translate: () => "Chương 1 Sơ nhập 七玄門",
        },
        fetch: () => {
          fetchCalled = true;
          return { ok: false, status: 504, text: () => "" };
        },
      }
    );
    assert.equal(result.ok, true);
    assert.equal(fetchCalled, false);
    assert.equal(result.data, "Chương 1 Sơ nhập 七玄門");
  });

  check("translate.js auto_failover falls back from offline primary to local with book_profile_prompt", () => {
    const calls = [];
    const localDb = makeMockLocalDatabase({
      "book_fb::bridge_book_profile": {
        book_prompt: "Giữ xưng hô sư phụ/đệ tử chuẩn tiên hiệp.",
      },
    });
    const { result } = runScript(
      "translate.js",
      ["韩立抬头望向山门。", "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"],
      {
        config: {
          bridge_mode: "auto_failover",
          bridge_url: "http://100.64.0.2:18765",
          bridge_token: "tok-primary",
          local_bridge_url: "http://127.0.0.1:18765",
          local_bridge_token: "tok-local",
          use_book_profile: "true",
        },
        localBook: { getInfo: () => ({ id: "book_fb", name: { raw: "Phàm Nhân" } }) },
        localDatabase: localDb,
        fetch: (url, opts) => {
          calls.push({ url, headers: opts.headers, body: opts.body });
          if (url.startsWith("http://100.64.0.2:18765")) {
            return { ok: false, status: 504, text: () => "" };
          }
          if (url === "http://127.0.0.1:18765/translate") {
            return {
              ok: true,
              status: 200,
              text: () => JSON.stringify({ ok: true, text: "Hàn Lập ngẩng đầu nhìn sơn môn." }),
            };
          }
          return { ok: false, status: 404, text: () => "" };
        },
      }
    );
    assert.equal(result.ok, true);
    assert.equal(result.data, "Hàn Lập ngẩng đầu nhìn sơn môn.");
    const trCall = calls.find((c) => c.url === "http://127.0.0.1:18765/translate");
    assert.ok(trCall, "Expected fallback call to local bridge");
    assert.equal(trCall.headers["X-Bridge-Token"], "tok-local");
    const parsedBody = JSON.parse(trCall.body);
    assert.equal(parsedBody.book_profile_prompt, "Giữ xưng hô sư phụ/đệ tử chuẩn tiên hiệp.");
  });

  check("translate.js local mode bypasses primary completely", () => {
    const calledUrls = [];
    const { result } = runScript(
      "translate.js",
      ["韩立抬头望向山门。", "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"],
      {
        config: {
          bridge_mode: "local",
          bridge_url: "http://100.64.0.2:18765",
          local_bridge_url: "http://127.0.0.1:18765",
        },
        fetch: (url) => {
          calledUrls.push(url);
          return {
            ok: true,
            status: 200,
            text: () => JSON.stringify({ ok: true, text: "Bản dịch từ local." }),
          };
        },
      }
    );
    assert.equal(result.ok, true);
    assert.equal(result.data, "Bản dịch từ local.");
    assert.deepEqual(calledUrls, ["http://127.0.0.1:18765/translate"]);
  });

  check("action_health.js shows both primary and local status in auto_failover", () => {
    const { result } = runScript("action_health.js", [], {
      config: {
        bridge_mode: "auto_failover",
        bridge_url: "http://100.64.0.2:18765",
        local_bridge_url: "http://127.0.0.1:18765",
      },
      fetch: (url) => {
        if (url.startsWith("http://100.64.0.2:18765/health")) {
          return {
            ok: true,
            status: 200,
            text: () => JSON.stringify({ ok: true, default_profile: "antigravity-lite", stats: { cache_entries: 21, glossary_entries: 5, book_profiles: 1 }, backends: { antigravity: "ready" } }),
          };
        }
        return { ok: false, status: 504, text: () => "" };
      },
    });
    assert.equal(result.ok, true);
    assert.ok(result.data.includes("[Chính] http://100.64.0.2:18765: OK"));
    assert.ok(result.data.includes("[Dự phòng] http://127.0.0.1:18765: OFFLINE"));
  });

  // 4. Live bridge tests
  const bridge = await startTempBridge();
  try {
    const qtAdded = [];
    const fakeBook = {
      getInfo: () => ({
        id: "book_js_01",
        name: { raw: "凡人修仙传" },
        author: { raw: "忘语" },
        description: { raw: "韩立踏入七玄门，拜墨大夫为师。" },
        totalChapter: 2,
        lastReadChapterIndex: 0,
      }),
      getTableOfContent: () => [
        { id: "c1", position: 0, title: { raw: "第一章 初入七玄门" } },
        { id: "c2", position: 1, title: { raw: "第二章 炼气期" } },
      ],
      getChapterContent: (pos) =>
        pos === 0
          ? {
              bookId: "book_js_01",
              position: 0,
              content: { raw: "韩立抬头望向七玄门山门，墨大夫微笑点头，筑基期之路漫长无比。" },
            }
          : null,
      getNames: () => ({}),
      getQtNames: () => ({}),
      getQtVietPhrases: () => ({}),
      addQtName: (src, dst) => qtAdded.push([src, dst]),
    };

    const sharedDb = makeMockLocalDatabase();

    check("model.js fetches live /models from local bridge via failover", () => {
      const { result } = runScript("model.js", [], {
        config: {
          bridge_mode: "auto_failover",
          bridge_url: offlineUrl,
          local_bridge_url: bridge.url,
        },
        fetch: makeSyncFetch(),
      });
      assert.equal(result.ok, true);
      assert.ok(result.data.some((m) => m.id === "mock"));
    });

    check("style.js fetches /styles from local bridge via failover", () => {
      const { result } = runScript("style.js", [], {
        config: {
          bridge_mode: "auto_failover",
          bridge_url: offlineUrl,
          local_bridge_url: bridge.url,
        },
        fetch: makeSyncFetch(),
      });
      assert.equal(result.ok, true);
      assert.ok(result.data.length >= 13);
    });

    check("action_build_profile.js analyzes book, saves localDatabase & QT Names", () => {
      const { result, logs } = runScript("action_build_profile.js", [], {
        config: {
          bridge_mode: "local",
          local_bridge_url: bridge.url,
          profile_builder_model: "mock",
          profile_scan_chapters: "5",
          profile_sync_qt_names: "true",
        },
        localBook: fakeBook,
        localDatabase: sharedDb,
        fetch: makeSyncFetch(),
      });
      assert.equal(result.ok, true);
      assert.ok(result.data.includes("Đã lập xong hồ sơ"));
      assert.ok(logs.some((l) => l.includes("Đọc được 2 tiêu đề mục lục và 1 chương lưu cục bộ")));
      assert.ok(sharedDb.list("book_js_01", "bridge_glossary").length >= 3);
      assert.ok(sharedDb.get("book_js_01", "bridge_book_profile", "book_prompt"));
      assert.ok(qtAdded.some(([s, d]) => s === "韩立" && d === "Hàn Lập"));
    });

    check("action_view_profile.js displays stored profile", () => {
      const { result, logs } = runScript("action_view_profile.js", [], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url },
        localBook: fakeBook,
        localDatabase: sharedDb,
        fetch: makeSyncFetch(),
      });
      assert.equal(result.ok, true);
      assert.ok(result.data.includes("huyen-huyen"));
      assert.ok(logs.some((l) => l.includes("Prompt riêng:")));
    });

    check("action_rolling_glossary.js adds new entities around current chapter", () => {
      const rollingBook = {
        ...fakeBook,
        getInfo: () => ({
          id: "book_js_01",
          name: { raw: "凡人修仙传" },
          author: { raw: "忘语" },
          lastReadChapterIndex: 1,
        }),
        getChapterContent: (pos) =>
          pos === 1
            ? {
                bookId: "book_js_01",
                position: 1,
                content: { raw: "韩立来到天南大陆的黄枫谷，开始修炼结丹期功法。" },
              }
            : null,
      };
      const { result } = runScript("action_rolling_glossary.js", [], {
        config: {
          bridge_mode: "local",
          local_bridge_url: bridge.url,
          rolling_glossary_model: "mock",
          profile_scan_chapters: "5",
          profile_sync_qt_names: "true",
        },
        localBook: rollingBook,
        localDatabase: sharedDb,
        fetch: makeSyncFetch(),
      });
      assert.equal(result.ok, true);
      assert.ok(result.data.includes("Đã bổ sung"));
      assert.ok(qtAdded.some(([s, d]) => s === "黄枫谷" && d === "Hoàng Phong Cốc"));
    });

    check("translate.js applies generated profile & glossary for next chapter", () => {
      const { result } = runScript(
        "translate.js",
        ["韩立在七玄门突破筑基期。", "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"],
        {
          config: {
            bridge_mode: "local",
            local_bridge_url: bridge.url,
            send_vbook_dict: "true",
            use_book_profile: "true",
          },
          localBook: fakeBook,
          localDatabase: sharedDb,
          fetch: makeSyncFetch(),
        }
      );
      assert.equal(result.ok, true);
      assert.ok(result.data.includes("Hàn Lập"));
      assert.ok(result.data.includes("Thất Huyền Môn"));
      assert.ok(result.data.includes("Trúc Cơ kỳ"));
    });

    check("action_health.js, action_sync_glossary.js (with profile), action_clear_cache.js work live", () => {
      const h = runScript("action_health.js", [], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url },
        fetch: makeSyncFetch(),
      });
      assert.equal(h.result.ok, true);
      assert.ok(h.result.data.includes("OK"));

      sharedDb.upsert("book_js_01", "bridge_book_profile", "book_prompt", "Prompt đã chỉnh tay trên vBook");
      const s = runScript("action_sync_glossary.js", [], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url },
        localBook: fakeBook,
        localDatabase: sharedDb,
        fetch: makeSyncFetch(),
      });
      assert.equal(s.result.ok, true);
      assert.ok(s.result.data.includes("đồng bộ"));
      assert.ok(s.result.data.includes("cập nhật Prompt riêng"));

      const v = runScript("action_view_profile.js", [], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url },
        localBook: fakeBook,
        localDatabase: sharedDb,
        fetch: makeSyncFetch(),
      });
      assert.equal(v.result.ok, true);
      assert.ok(v.logs.some((l) => l.includes("Prompt đã chỉnh tay trên vBook")));

      const c = runScript("action_clear_cache.js", [], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url },
        localBook: fakeBook,
        fetch: makeSyncFetch(),
      });
      assert.equal(c.result.ok, true);
      assert.ok(c.result.data.includes("Đã xóa"));
    });

    check("translate.js auto-prefetches upcoming chapters and warms Bridge cache", () => {
      const ch1Raw = "第一章：出发。韩立背上简陋包袱，踏上前往七玄门的山路，心中满怀期待。";
      const ch2Raw = "第二章：考核。七玄门弟子站在广场上，宣布今年的入门测试正式开始。";
      const ch3Raw = "第三章：落选。韩立虽然体质平平，却因为墨大夫看中而留在了神手谷。";
      const ch3Html = "<p>" + ch3Raw + "</p>";
      const pfBook = {
        getInfo: () => ({
          id: "book_pf_01",
          name: { raw: "Phàm Nhân Prefetch" },
          author: { raw: "忘语" },
          totalChapter: 3,
          lastReadChapterIndex: 0,
        }),
        getTableOfContent: () => [
          { position: 0, title: { raw: "第一章：出发" } },
          { position: 1, title: { raw: "第二章：考核" } },
          { position: 2, title: { raw: "第三章：落选" } },
        ],
        getChapterContent: (pos) => {
          if (pos === 0) return { content: { raw: ch1Raw } };
          if (pos === 1) return { content: { raw: ch2Raw } };
          if (pos === 2) return { content: { raw: ch3Html } };
          return null;
        },
        getNames: () => ({}),
        getQtNames: () => ({}),
      };
      const pfCaptured = [];
      const baseFetch = makeSyncFetch();
      const wrapFetch = (url, opts) => {
        if (url.endsWith("/translate") && opts && opts.body) {
          pfCaptured.push(JSON.parse(opts.body));
        }
        return baseFetch(url, opts);
      };

      // Reading chapter 1 triggers prefetch of chapter 2 and 3
      const r1 = runScript("translate.js", [ch1Raw, "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"], {
        config: { bridge_mode: "local", local_bridge_url: bridge.url, prefetch_chapters: "2", send_vbook_dict: "true" },
        localBook: pfBook,
        localDatabase: sharedDb,
        fetch: wrapFetch,
      });
      assert.equal(r1.result.ok, true);
      assert.equal(pfCaptured.length, 1);
      assert.ok(Array.isArray(pfCaptured[0].prefetch_items));
      assert.equal(pfCaptured[0].prefetch_items.length, 2);
      assert.equal(pfCaptured[0].prefetch_items[0].text, ch2Raw);

      // Wait synchronously for Bridge background worker to finish caching ch2
      const waitDeadline = Date.now() + 5000;
      const sleepBuf = new Int32Array(new SharedArrayBuffer(4));
      while (Date.now() < waitDeadline) {
        const hRes = baseFetch(bridge.url + "/health", { method: "GET" });
        const hJson = JSON.parse(hRes.text());
        if (hJson.stats.prefetch_pending === 0 && hJson.stats.cache_entries >= 4) {
          break;
        }
        Atomics.wait(sleepBuf, 0, 0, 60);
      }

      // Opening chapter 2 should now be an instant cache hit (cached: true)
      const checkRes = baseFetch(bridge.url + "/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ch2Raw,
          from: "zh-CN",
          to: "vi",
          source: "chapterContent",
          model: "mock",
          style: "huyen-huyen",
          book: { id: "book_pf_01", title: "Phàm Nhân Prefetch", author: "忘语" },
          book_glossary: [],
          use_book_profile: true,
          custom_instruction: "",
          bypass_cache: false,
        }),
      });
      const checkJson = JSON.parse(checkRes.text());
      assert.equal(checkJson.ok, true);
      assert.equal(checkJson.cached, true);
      assert.equal(checkJson.meta.elapsed_ms, 0);
    });
  } finally {
    bridge.proc.kill("SIGTERM");
    await new Promise((resolve) => bridge.proc.once("exit", resolve));
  }

  console.log(`\nNode extension harness: ${passed} passed, 0 failed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
