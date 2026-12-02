"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

function runCliAsync(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    const out = [];
    const err = [];
    child.stdout.on("data", (c) => out.push(c));
    child.stderr.on("data", (c) => err.push(c));
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({
        status: code,
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
      });
    });
  });
}

const {
  resolveItemUrl,
  detectCloudflareChallenge,
  validateChapterContent,
  runE2e,
} = require("./vbook.js");

function makeTempExt(type, scriptsObj) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vbook-e2e-test-"));
  const srcDir = path.join(dir, "src");
  fs.mkdirSync(srcDir, { recursive: true });
  const scriptMap = {};
  for (const [k, fileName] of Object.entries(scriptsObj)) {
    scriptMap[k] = fileName;
    fs.writeFileSync(path.join(srcDir, fileName), "function execute() { return Response.success([]); }\n", "utf8");
  }
  const plugin = {
    metadata: {
      name: "MockExt",
      author: "MuseAi",
      version: 1,
      source: "https://example.com",
      regexp: "^https://example\\.com/.+$",
      locale: "vi_VN",
      type: type,
      description: "mock",
    },
    script: scriptMap,
    config: {},
  };
  fs.writeFileSync(path.join(dir, "plugin.json"), JSON.stringify(plugin, null, 2), "utf8");
  return dir;
}

function startMockVbookServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.method === "GET" && req.url === "/connect") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: 200, data: "HONOR PTP-AN10" }));
        return;
      }
      if (req.method === "POST" && req.url === "/extension/test") {
        const chunks = [];
        req.on("data", (c) => chunks.push(c));
        req.on("end", () => {
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          const inp = JSON.parse(body.input);
          const out = handler(inp.script, inp.vararg || [], body);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(out));
        });
        return;
      }
      res.writeHead(404);
      res.end("Not Found");
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: "http://127.0.0.1:" + addr.port });
    });
  });
}

test("pure helpers: resolveItemUrl, detectCloudflareChallenge, validateChapterContent", () => {
  assert.equal(resolveItemUrl("/truyen/1", "", "https://example.com"), "https://example.com/truyen/1");
  assert.equal(resolveItemUrl("?old_first=1&page=1", "https://example.com/truyen/a", "https://example.com"), "https://example.com/truyen/a?old_first=1&page=1");
  assert.equal(resolveItemUrl("//cdn.example.com/1.jpg", "", "https://example.com"), "https://cdn.example.com/1.jpg");

  assert.equal(detectCloudflareChallenge("<html><title>Just a moment...</title></html>").matched, true);
  assert.equal(detectCloudflareChallenge("HTTP 403 blocked by Cloudflare Turnstile").matched, true);
  assert.equal(detectCloudflareChallenge("Chương 1: Khởi đầu bình thường").matched, false);

  const novelOk = validateChapterContent("novel", "<p>" + "Nội dung truyện hợp lệ rất dài. ".repeat(5) + "</p>", 50);
  assert.equal(novelOk.ok, true);
  assert.equal(novelOk.status, "PASS");

  const novelShort = validateChapterContent("novel", "<p>Ngắn</p>", 50);
  assert.equal(novelShort.ok, false);
  assert.equal(novelShort.status, "FAIL");

  const novelJunk = validateChapterContent("novel", "<!DOCTYPE html><html><head><title>404 Not Found</title></head><body><h1>Not Found on this server because something failed long enough</h1></body></html>", 10);
  assert.equal(novelJunk.ok, false);
  assert.equal(novelJunk.status, "FAIL");
  assert.equal(novelJunk.reason, "JUNK_ERROR_HTML");
});

test("runE2e PASS full chain: home -> gen -> detail -> page -> toc -> chap (novel)", async () => {
  const extDir = makeTempExt("novel", {
    home: "home.js",
    gen: "gen.js",
    search: "search.js",
    detail: "detail.js",
    page: "page.js",
    toc: "toc.js",
    chap: "chap.js",
  });
  const calls = [];
  const { server, url } = await startMockVbookServer((script, vararg) => {
    calls.push({ script, vararg });
    if (script === "home.js") return { code: 200, data: { code: 0, data: [{ title: "Mới", input: "/moi", script: "gen.js" }] } };
    if (script === "gen.js") return { code: 200, data: { code: 0, data: [{ name: "Truyện A", link: "/book/1", host: "https://example.com" }] } };
    if (script === "detail.js") return { code: 200, data: { code: 0, data: { name: "Truyện A", author: "Tester" } } };
    if (script === "page.js") return { code: 200, data: { code: 0, data: ["?page=1"] } };
    if (script === "toc.js") {
      assert.equal(vararg[0], "https://example.com/book/1?page=1");
      return { code: 200, data: { code: 0, data: [{ name: "VIP", url: "/vip", pay: true }, { name: "C1", url: "/chap/1" }] } };
    }
    if (script === "chap.js") {
      assert.equal(vararg[0], "https://example.com/chap/1");
      return { code: 200, data: { code: 0, data: "<p>" + "Văn bản chương truyện đầy đủ nội dung hợp lệ. ".repeat(4) + "</p>" } };
    }
    return { code: 403, message: "unexpected script " + script };
  });

  try {
    const res = await runE2e(url, extDir, { device: "HONOR PTP-AN10" });
    assert.equal(res.verdict, "PASS");
    assert.equal(res.exitCode, 0);
    assert.equal(res.bookUrl, "https://example.com/book/1");
    assert.equal(res.chapUrl, "https://example.com/chap/1");
    assert.deepEqual(calls.map((c) => c.script), ["home.js", "gen.js", "detail.js", "page.js", "toc.js", "chap.js"]);
  } finally {
    server.close();
    fs.rmSync(extDir, { recursive: true, force: true });
  }
});

test("runE2e PASS for comic and video types", async () => {
  const comicDir = makeTempExt("comic", { search: "search.js", detail: "detail.js", toc: "toc.js", chap: "chap.js" });
  const videoDir = makeTempExt("video", { search: "search.js", detail: "detail.js", toc: "toc.js", chap: "chap.js" });
  const { server, url } = await startMockVbookServer((script) => {
    if (script === "search.js") return { code: 200, data: { code: 0, data: [{ name: "Item", link: "https://example.com/i/1" }] } };
    if (script === "detail.js") return { code: 200, data: { code: 0, data: { name: "Item" } } };
    if (script === "toc.js") return { code: 200, data: { code: 0, data: [{ name: "Ch 1", url: "https://example.com/c/1" }] } };
    if (script === "chap.js") {
      return { code: 200, data: { code: 0, data: [{ link: "https://cdn.example.com/p1.jpg" }] } };
    }
    return { code: 403 };
  });

  try {
    const cRes = await runE2e(url, comicDir, {});
    assert.equal(cRes.verdict, "PASS");
    assert.equal(cRes.exitCode, 0);

    const vRes = await runE2e(url, videoDir, {});
    assert.equal(vRes.verdict, "PASS");
    assert.equal(vRes.exitCode, 0);
  } finally {
    server.close();
    fs.rmSync(comicDir, { recursive: true, force: true });
    fs.rmSync(videoDir, { recursive: true, force: true });
  }
});

test("runE2e detects FAIL (empty/junk) and NEEDS_HUMAN_CF (exit 2) + CLI --json", async () => {
  const extDir = makeTempExt("novel", { search: "search.js", detail: "detail.js", toc: "toc.js", chap: "chap.js" });
  let mode = "cf_search";
  const { server, url } = await startMockVbookServer((script) => {
    if (mode === "cf_search" && script === "search.js") {
      return { code: 200, data: { code: 1, data: "HTTP 403: Just a moment... cf-browser-verification" } };
    }
    if (script === "search.js") return { code: 200, data: { code: 0, data: [{ name: "A", link: "https://example.com/a" }] } };
    if (script === "detail.js") return { code: 200, data: { code: 0, data: { name: "A" } } };
    if (script === "toc.js") return { code: 200, data: { code: 0, data: [{ name: "1", url: "https://example.com/a/1" }] } };
    if (script === "chap.js") {
      if (mode === "empty_chap") return { code: 200, data: { code: 0, data: "<p>   </p>" } };
      if (mode === "cf_chap") return { code: 200, data: { code: 0, data: "<html><title>Attention Required! | Cloudflare</title></html>" } };
      return { code: 200, data: { code: 0, data: "Nội dung chương hợp lệ dài hơn năm mươi ký tự để pass kiểm tra." } };
    }
    return { code: 403 };
  });

  const repoRoot = path.resolve(__dirname, "..");
  try {
    const cfSearch = await runE2e(url, extDir, {});
    assert.equal(cfSearch.verdict, "NEEDS_HUMAN_CF");
    assert.equal(cfSearch.exitCode, 2);

    mode = "empty_chap";
    const emptyRes = await runE2e(url, extDir, {});
    assert.equal(emptyRes.verdict, "FAIL");
    assert.equal(emptyRes.exitCode, 1);

    mode = "cf_chap";
    const cliCf = await runCliAsync(
      [path.join(repoRoot, "scripts", "cli.js"), "e2e", extDir, "--server", url, "--json"],
      repoRoot
    );
    assert.equal(cliCf.status, 2);
    const parsedCf = JSON.parse(cliCf.stdout);
    assert.equal(parsedCf.verdict, "NEEDS_HUMAN_CF");

    mode = "ok";
    const cliOk = await runCliAsync(
      [path.join(repoRoot, "scripts", "cli.js"), "e2e", extDir, "--server", url, "--json"],
      repoRoot
    );
    assert.equal(cliOk.status, 0);
    const parsedOk = JSON.parse(cliOk.stdout);
    assert.equal(parsedOk.verdict, "PASS");
  } finally {
    server.close();
    fs.rmSync(extDir, { recursive: true, force: true });
  }
});


test("listExtDirs recursively scans extensions/<type>/<name> and ignores incomplete dirs", () => {
  const { listExtDirs } = require("./vbook.js");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vbook-list-ext-"));
  try {
    const extA = path.join(root, "extensions", "novel", "ext_a");
    const extB = path.join(root, "extensions", "comic", "ext_b");
    const incomplete = path.join(root, "extensions", "novel", "missing_src");
    fs.mkdirSync(path.join(extA, "src"), { recursive: true });
    fs.writeFileSync(path.join(extA, "plugin.json"), "{}");
    fs.mkdirSync(path.join(extB, "src"), { recursive: true });
    fs.writeFileSync(path.join(extB, "plugin.json"), "{}");
    fs.mkdirSync(incomplete, { recursive: true });
    fs.writeFileSync(path.join(incomplete, "plugin.json"), "{}");

    assert.deepEqual(listExtDirs(root), ["extensions/comic/ext_b", "extensions/novel/ext_a"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("request() enforces timeout against hanging server and wrapper parity matches scripts/vbook.js", async () => {
  const { request } = require("./vbook.js");
  const skillWrapper = require("../.agents/skills/vbook-extensions/scripts/vbook.js");
  assert.equal(skillWrapper.runE2e, runE2e);
  assert.equal(skillWrapper.request, request);

  const hangServer = http.createServer((_req, _res) => {
    // intentionally never respond
  });
  await new Promise((r) => hangServer.listen(0, "127.0.0.1", r));
  const hangUrl = "http://127.0.0.1:" + hangServer.address().port + "/connect";
  try {
    await assert.rejects(() => request("GET", hangUrl, null, 60), /timeout after 60ms/);
  } finally {
    hangServer.closeAllConnections();
    hangServer.close();
  }
});

test("testall exits non-zero when 0 extensions exist or when an extension crashes/is BAD_PLUGIN", async () => {
  const emptyRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vbook-testall-empty-"));
  const repoRoot = path.resolve(__dirname, "..");
  const vbookScript = path.join(repoRoot, "scripts", "vbook.js");
  try {
    const emptyRun = await runCliAsync([vbookScript, "testall", "--server", "http://127.0.0.1:9"], emptyRoot);
    assert.equal(emptyRun.status, 1);
    assert.match(emptyRun.stderr, /no extensions found/i);

    const crashRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vbook-testall-crash-"));
    const badExt = path.join(crashRoot, "extensions", "novel", "bad");
    fs.mkdirSync(path.join(badExt, "src"), { recursive: true });
    fs.writeFileSync(path.join(badExt, "plugin.json"), "{invalid json");

    const { server, url } = await startMockVbookServer(() => ({ code: 200, data: [] }));
    try {
      const crashRun = await runCliAsync([vbookScript, "testall", "--server", url], crashRoot);
      assert.equal(crashRun.status, 1);
      assert.match(crashRun.stdout, /BAD_PLUGIN/);
    } finally {
      server.close();
      fs.rmSync(crashRoot, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(emptyRoot, { recursive: true, force: true });
  }
});
