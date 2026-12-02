#!/usr/bin/env node
// vbook extension CLI — build payload from disk, call the vBook local REST API directly
// (see extension_docs.md). No MCP. Lives in the skill dir but operates on the repo it's
// invoked from; run from the repo root:
//   node .agents/skills/vbook-extensions/scripts/vbook.js connect
//   node .agents/skills/vbook-extensions/scripts/vbook.js install <ext-dir> [--no-icon]
//   node .agents/skills/vbook-extensions/scripts/vbook.js build   <ext-dir> [outfile.zip]
//   node .agents/skills/vbook-extensions/scripts/vbook.js test    <ext-dir> <script.js> [arg1 arg2 ...]
//
// Server selection order:
//   1. --server <url>            (single explicit server, no probing)
//   2. env VBOOK_SERVER          (single explicit server, no probing)
//   3. scripts/servers.json      ({ "servers": ["http://ip:port", ...] }) — each is
//      probed via GET /connect; the FIRST that answers is used. If none answer, or
//      the file is missing/empty, it fails loudly telling you what to fix.
// Every command confirms the chosen server via /connect and prints its device.
// Icon is included for install/build if <ext-dir>/icon.png exists; omit with --no-icon.

const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const { URL } = require("url");

// servers.json lives next to this script (gitignored; copy servers.example.json).
const SERVERS_FILE = path.join(__dirname, "servers.json");
const SERVERS_EXAMPLE = path.join(__dirname, "servers.example.json");

function die(msg) { console.error("ERROR: " + msg); process.exit(1); }

// The script lives under .agents/skills/vbook-extensions/scripts/ but operates on
// the repo it is invoked from — resolve everything against the current working dir.
function repoRoot() { return process.cwd(); }

const DEFAULT_REQUEST_TIMEOUT_MS = 45000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

// One HTTP request returning { status, text } with default timeout & 5 MB cap.
function request(method, urlStr, bodyObj, timeoutMs) {
  return requestTimeout(method, urlStr, bodyObj, timeoutMs || DEFAULT_REQUEST_TIMEOUT_MS);
}

function parseJson(text) {
  try { return JSON.parse(text); } catch (e) { return null; }
}

// One HTTP request with a hard timeout (ms) and 5 MB response cap. Resolves { status, text } or throws.
function requestTimeout(method, urlStr, bodyObj, timeoutMs) {
  const effectiveTimeout = timeoutMs || DEFAULT_REQUEST_TIMEOUT_MS;
  return new Promise(function (resolve, reject) {
    const u = new URL(urlStr);
    const lib = u.protocol === "https:" ? https : http;
    const body = bodyObj != null ? JSON.stringify(bodyObj) : null;
    const headers = { "Accept": "application/json" };
    if (body != null) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(body);
    }
    let settled = false;
    function fail(err) {
      if (settled) return;
      settled = true;
      reject(err);
    }
    const req = lib.request({
      hostname: u.hostname,
      port: u.port || (u.protocol === "https:" ? 443 : 80),
      path: u.pathname + u.search,
      method: method,
      headers: headers,
    }, function (res) {
      const chunks = [];
      let totalBytes = 0;
      res.on("data", function (c) {
        if (settled) return;
        const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
        totalBytes += buf.length;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          res.destroy();
          fail(new Error("response exceeds " + MAX_RESPONSE_BYTES + " bytes"));
          return;
        }
        chunks.push(buf);
      });
      res.on("end", function () {
        if (settled) return;
        settled = true;
        resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString("utf8") });
      });
      res.on("error", fail);
    });
    req.on("error", fail);
    req.setTimeout(effectiveTimeout, function () {
      const err = new Error("timeout after " + effectiveTimeout + "ms");
      req.destroy(err);
      fail(err);
    });
    if (body != null) req.write(body);
    req.end();
  });
}

function pad(s) { s = String(s); return (s + "                    ").slice(0, 20); }
function padStatus(s) { s = String(s); return (s + "            ").slice(0, 12); }
function prog(i, n) { return ("[" + (i + 1) + "/" + n + "]").padEnd(9, " ") + " "; }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// Host of a URL string, or "" if unparseable (relative links yield "").
function hostOf(s) {
  try { return new URL(s).host.replace(/^www\./, ""); } catch (e) { return ""; }
}

// Best host for a listing item: absolute link/url host, else the explicit `host` field.
// (Many exts emit relative links + a separate absolute `host`.)
function pickHost(item) {
  return hostOf(item.link || item.url || "") || hostOf(item.host || "");
}

// List ext dirs recursively under extensions/<type>/<name> that have plugin.json + src/.
function listExtDirs(rootDir) {
  const root = rootDir || repoRoot();
  const extRoot = path.join(root, "extensions");
  if (!fs.existsSync(extRoot)) return [];
  const out = [];
  let types = [];
  try { types = fs.readdirSync(extRoot).sort(); } catch (e) { return []; }
  for (let i = 0; i < types.length; i++) {
    const typeDir = path.join(extRoot, types[i]);
    try { if (!fs.statSync(typeDir).isDirectory()) continue; } catch (e) { continue; }
    let names = [];
    try { names = fs.readdirSync(typeDir).sort(); } catch (e) { continue; }
    for (let j = 0; j < names.length; j++) {
      const fullDir = path.join(typeDir, names[j]);
      try {
        if (
          fs.statSync(fullDir).isDirectory() &&
          fs.existsSync(path.join(fullDir, "plugin.json")) &&
          fs.existsSync(path.join(fullDir, "src"))
        ) {
          out.push(["extensions", types[i], names[j]].join("/"));
        }
      } catch (e) {
        // skip unreadable entries
      }
    }
  }
  return out.sort();
}

// Run one script against the server, return { code, dataLen, firstHost, empty, err, raw, out }.
async function runScript(server, extDir, script, vararg, timeoutMs) {
  const p = buildPayload(extDir, false);
  p.input = JSON.stringify({ script: script, vararg: vararg });
  let res;
  try {
    res = await requestTimeout("POST", new URL("/extension/test", server).toString(), p, timeoutMs);
  } catch (e) {
    return { unreachable: true, err: e.message };
  }
  const rawSnippet = typeof res.text === "string" ? res.text.slice(0, 4000) : "";
  const j = parseJson(res.text);
  if (!j) return { err: "bad response: " + res.text.slice(0, 120), raw: rawSnippet };
  // Server wraps the script result: outer { code, log, data|message } where data itself
  // is the script's Response object { code, data, data2 }. Unwrap to the inner payload.
  let inner = j.data != null ? j.data : j.message;
  let scriptCode = j.code;
  if (inner && typeof inner === "object" && !Array.isArray(inner) && ("code" in inner) && ("data" in inner)) {
    scriptCode = inner.code;
    inner = inner.data;
  }
  const out = inner;
  const r = { code: scriptCode, log: j.log, raw: rawSnippet, out: out };
  if (j.code !== 200 && j.code != null && !r.err) {
    r.err = typeof j.message === "string" ? j.message : ("HTTP/script code=" + j.code);
  }
  if (typeof out === "string") {
    // string data: either content, an error message, or empty
    r.text = out;
    if (/Error|Exception|not defined|Cannot find/.test(out)) r.err = out.split("\n")[0];
  } else if (Array.isArray(out)) {
    r.count = out.length;
    r.empty = out.length === 0;
    const first = out[0] || {};
    r.firstHost = pickHost(first);
    r.firstLink = first.link || first.url || "";
  } else if (out && typeof out === "object") {
    r.count = 1;
    r.firstHost = pickHost(out);
    r.firstLink = out.link || out.url || "";
  }
  return r;
}

// Classify a search/listing run + source host into a status label.
function classify(run, srcHost) {
  if (!run) return { status: "NO_SCRIPT", note: "" };
  if (run.unreachable) return { status: "UNREACHABLE", note: run.err };
  if (run.err) return { status: "CRASH", note: run.err };
  if (run.code === 1) return { status: "AUTH/MSG", note: (run.text || "").slice(0, 80) };
  if (run.empty) return { status: "EMPTY", note: "code0 but 0 items" };
  if (run.count > 0 && run.firstHost) {
    if (srcHost && run.firstHost !== srcHost) {
      return { status: "MOVED", note: srcHost + " -> " + run.firstHost };
    }
    return { status: "WORK", note: run.count + " items @ " + run.firstHost };
  }
  if (run.count > 0) return { status: "WORK", note: run.count + " items" };
  return { status: "UNKNOWN", note: "code=" + run.code };
}

// Probe one server's GET /connect. Returns { ok, device, error } — never throws.
async function probeServer(server) {
  let res;
  try {
    res = await request("GET", new URL("/connect", server).toString());
  } catch (e) {
    return { ok: false, error: e.message };
  }
  const j = parseJson(res.text);
  const device = j && j.data != null ? String(j.data) : res.text.trim();
  if (res.status !== 200) {
    return { ok: false, error: "/connect returned " + res.status + " " + (device || "") };
  }
  return { ok: true, device: device };
}

// Read the server list from servers.json. Returns [] if missing/invalid.
function readServerList() {
  if (!fs.existsSync(SERVERS_FILE)) return null; // null = file not present
  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(SERVERS_FILE, "utf8"));
  } catch (e) {
    die("servers.json is not valid JSON: " + e.message);
  }
  const list = Array.isArray(cfg.servers) ? cfg.servers.filter(function (s) { return typeof s === "string" && s.trim(); }) : [];
  return list;
}

// Resolve which server to use and return { server, device }.
// When quiet=true, connection status is printed to stderr so stdout stays clean for --json.
async function resolveServerInfo(explicit, quiet) {
  const log = quiet ? console.error : console.log;
  if (explicit) {
    const r = await probeServer(explicit);
    if (!r.ok) {
      die("cannot reach vBook server at " + explicit + " (" + r.error + ").\n" +
          "  -> On the phone, open the vBook app and turn ON debug/dev mode (starts the local server),\n" +
          "     then re-run with --server http://<ip>:<port> (or set VBOOK_SERVER).");
    }
    log("[connect] device: " + (r.device || "(unknown)") + "  @ " + explicit);
    return { server: explicit, device: r.device || "" };
  }

  const list = readServerList();
  if (list === null) {
    die("no server configured.\n" +
        "  -> Copy " + relToRepo(SERVERS_EXAMPLE) + " to " + relToRepo(SERVERS_FILE) + " and put your\n" +
        "     vBook dev-server URL(s) in it (open the vBook app, turn ON debug/dev mode to see the IP:port).\n" +
        "     Or pass --server http://<ip>:<port> / set VBOOK_SERVER.");
  }
  if (list.length === 0) {
    die("servers.json has no servers listed. Add at least one \"http://<ip>:<port>\" to its \"servers\" array,\n" +
        "  or pass --server http://<ip>:<port>.");
  }

  const failures = [];
  for (let i = 0; i < list.length; i++) {
    const server = list[i];
    const r = await probeServer(server);
    if (r.ok) {
      log("[connect] device: " + (r.device || "(unknown)") + "  @ " + server +
          (failures.length ? "  (skipped " + failures.length + " unreachable)" : ""));
      return { server: server, device: r.device || "" };
    }
    failures.push(server + " -> " + r.error);
  }
  die("none of the " + list.length + " server(s) in servers.json responded:\n" +
      failures.map(function (f) { return "  - " + f; }).join("\n") + "\n" +
      "  -> Open the vBook app and turn ON debug/dev mode, confirm the IP:port matches servers.json.");
}

async function resolveServer(explicit, quiet) {
  const info = await resolveServerInfo(explicit, quiet);
  return info.server;
}

// Display a path relative to the repo root for friendlier messages.
function relToRepo(p) {
  const rel = path.relative(repoRoot(), p);
  return rel && !rel.startsWith("..") ? rel : p;
}

// Build { plugin, src, icon? } from an extension directory on disk.
function buildPayload(extDir, wantIcon) {
  const dir = path.resolve(repoRoot(), extDir);
  const pluginPath = path.join(dir, "plugin.json");
  const srcDir = path.join(dir, "src");
  if (!fs.existsSync(pluginPath)) die("plugin.json not found in " + dir);
  if (!fs.existsSync(srcDir)) die("src/ not found in " + dir);

  const src = {};
  for (const f of fs.readdirSync(srcDir)) {
    if (f.endsWith(".js")) src[f] = fs.readFileSync(path.join(srcDir, f), "utf8");
  }
  const payload = {
    plugin: fs.readFileSync(pluginPath, "utf8"),
    src: JSON.stringify(src),
  };
  if (wantIcon) {
    const iconPath = path.join(dir, "icon.png");
    if (fs.existsSync(iconPath)) payload.icon = fs.readFileSync(iconPath).toString("base64");
  }
  return payload;
}

// Pull an explicit --server <url> out of argv; else env VBOOK_SERVER; else null
// (null means "probe servers.json"). Splices --server out of args in place.
function extractServer(args) {
  const i = args.indexOf("--server");
  if (i !== -1) {
    const val = args[i + 1] || die("--server needs a URL");
    args.splice(i, 2);
    return val;
  }
  return process.env.VBOOK_SERVER || null;
}

function resolveItemUrl(rawUrl, fallbackHost, sourceUrl) {
  const s = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("//")) return "https:" + s;
  let base = (typeof fallbackHost === "string" && fallbackHost.trim()) ||
             (typeof sourceUrl === "string" && sourceUrl.trim()) || "";
  if (!base) return s;
  if (!/^https?:\/\//i.test(base)) {
    base = base.startsWith("//") ? ("https:" + base) : ("https://" + base);
  }
  try {
    return new URL(s, base).toString();
  } catch (e) {
    return s;
  }
}

const CF_PATTERNS = [
  { re: /just a moment/i, label: "Cloudflare Just a moment" },
  { re: /cf-browser-verification/i, label: "cf-browser-verification" },
  { re: /cf_chl_opt|cf_chl_prog/i, label: "cf_chl challenge" },
  { re: /challenges\.cloudflare\.com/i, label: "challenges.cloudflare.com" },
  { re: /attention required!?\s*\|\s*cloudflare/i, label: "Cloudflare Attention Required" },
  { re: /verify you are human/i, label: "Human verification challenge" },
  { re: /enable javascript and cookies to continue/i, label: "JS/cookie challenge" },
  { re: /checking your browser/i, label: "Browser check challenge" },
  { re: /cf_clearance/i, label: "cf_clearance required" },
  { re: /turnstile/i, label: "Cloudflare Turnstile" },
  { re: /ddos-guard/i, label: "DDoS-Guard challenge" },
  { re: /(?:http|status|code)[\s:=]*(?:403|503)\b.*(?:cloudflare|challenge|blocked|bot|captcha|cf)/i, label: "HTTP 403/503 anti-bot" },
  { re: /(?:cloudflare|challenge|captcha|turnstile|anti-bot).*\b(?:403|503)\b/i, label: "Cloudflare 403/503" },
];

function detectCloudflareChallenge(input) {
  let parts = [];
  if (typeof input === "string") {
    parts.push(input);
  } else if (input && typeof input === "object") {
    for (const k of ["text", "err", "log", "raw"]) {
      if (typeof input[k] === "string" && input[k]) parts.push(input[k]);
    }
    if (input.out != null) {
      parts.push(typeof input.out === "string" ? input.out : JSON.stringify(input.out));
    }
  }
  const haystack = parts.join("\n");
  if (!haystack) return { matched: false, reason: "" };
  for (let i = 0; i < CF_PATTERNS.length; i++) {
    if (CF_PATTERNS[i].re.test(haystack)) {
      return { matched: true, reason: CF_PATTERNS[i].label };
    }
  }
  return { matched: false, reason: "" };
}

function stripHtmlText(html) {
  return String(html || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function validateChapterContent(extType, out, minTextLen) {
  const minLen = typeof minTextLen === "number" && minTextLen > 0 ? minTextLen : 50;
  const cf = detectCloudflareChallenge({ out: out });
  if (cf.matched) {
    return { ok: false, status: "NEEDS_HUMAN_CF", reason: cf.reason };
  }
  const t = String(extType || "novel").toLowerCase();
  if (t === "comic") {
    if (!Array.isArray(out) || out.length === 0) {
      return { ok: false, status: "FAIL", reason: "EMPTY_OR_INVALID_COMIC_IMAGES" };
    }
    let validCount = 0;
    for (let i = 0; i < out.length; i++) {
      const item = out[i];
      const u = typeof item === "string" ? item : (item && (item.link || item.data || item.url) || "");
      if (/^(?:https?:\/\/|data:image\/)/i.test(String(u).trim())) validCount++;
    }
    if (validCount === 0) {
      return { ok: false, status: "FAIL", reason: "EMPTY_OR_INVALID_COMIC_IMAGES" };
    }
    return { ok: true, status: "PASS", summary: validCount + " image(s)" };
  }
  if (t === "video" || t === "audio") {
    let validCount = 0;
    if (Array.isArray(out)) {
      for (let i = 0; i < out.length; i++) {
        const item = out[i];
        const u = typeof item === "string" ? item : (item && (item.data || item.link || item.url) || "");
        if (String(u).trim()) validCount++;
      }
    } else if (out && typeof out === "object") {
      const u = out.data || out.link || out.url || "";
      if (String(u).trim()) validCount = 1;
    } else if (typeof out === "string" && out.trim()) {
      validCount = 1;
    }
    if (validCount === 0) {
      return { ok: false, status: "FAIL", reason: "EMPTY_OR_INVALID_MEDIA_SOURCES" };
    }
    return { ok: true, status: "PASS", summary: validCount + " source(s)" };
  }
  if (typeof out !== "string") {
    return { ok: false, status: "FAIL", reason: "EMPTY_OR_SHORT_CONTENT (non-string)" };
  }
  if ((/<!doctype\s+html/i.test(out) || /<html\b/i.test(out)) &&
      /<title>\s*(?:404|403|500|502|503|504|error|not found|access denied|bad gateway)/i.test(out)) {
    return { ok: false, status: "FAIL", reason: "JUNK_ERROR_HTML" };
  }
  const plain = stripHtmlText(out);
  if (plain.length < minLen) {
    return { ok: false, status: "FAIL", reason: "EMPTY_OR_SHORT_CONTENT (" + plain.length + " chars)" };
  }
  return { ok: true, status: "PASS", summary: plain.length + " chars" };
}

function pickDefaultQuery(extDir) {
  const testPath = path.join(path.resolve(repoRoot(), extDir), "test.json");
  try {
    if (!fs.existsSync(testPath)) return "tien";
    const cfg = JSON.parse(fs.readFileSync(testPath, "utf8"));
    const cases = Array.isArray(cfg.cases) ? cfg.cases : [];
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i];
      if (c && c.script === "search.js" && typeof c.input === "string") {
        const inp = c.input.trim();
        if (inp && !inp.startsWith("/")) return inp;
      }
    }
  } catch (e) {
    // fallback to default keyword
  }
  return "tien";
}

function inspectStepFailure(run) {
  if (!run) return { status: "FAIL", reason: "NO_RESPONSE" };
  if (run.unreachable) return { status: "FAIL", reason: "UNREACHABLE: " + (run.err || "") };
  const cf = detectCloudflareChallenge(run);
  if (cf.matched) return { status: "NEEDS_HUMAN_CF", reason: cf.reason };
  if (run.err) return { status: "FAIL", reason: run.err };
  if (run.code === 1) return { status: "FAIL", reason: (run.text || "Response.error code=1").slice(0, 160) };
  return null;
}

async function runE2e(server, extDir, options) {
  const opts = options || {};
  const timeoutMs = opts.timeoutMs || 45000;
  const minTextLen = opts.minTextLen || 50;
  const explicitBookUrl = opts.bookUrl || "";
  const resolvedExtDir = path.resolve(repoRoot(), extDir);
  const pluginPath = path.join(resolvedExtDir, "plugin.json");
  const plugin = JSON.parse(fs.readFileSync(pluginPath, "utf8"));
  const meta = plugin.metadata || {};
  const scripts = plugin.script || {};
  const extType = meta.type || "novel";
  const sourceUrl = meta.source || "";
  const query = opts.query || pickDefaultQuery(extDir);
  const steps = [];

  function finish(verdict, bookUrl, chapUrl) {
    const exitCode = verdict === "PASS" ? 0 : (verdict === "NEEDS_HUMAN_CF" ? 2 : 1);
    return {
      verdict: verdict,
      exitCode: exitCode,
      server: server,
      device: opts.device || "",
      extension: extDir,
      type: extType,
      query: query,
      bookUrl: bookUrl || "",
      chapUrl: chapUrl || "",
      steps: steps,
      verifiedAt: new Date().toISOString(),
    };
  }

  async function execStep(stepName, scriptName, vararg) {
    const t0 = Date.now();
    const run = await runScript(server, extDir, scriptName, vararg, timeoutMs);
    const durationMs = Date.now() - t0;
    const fail = inspectStepFailure(run);
    return { run: run, durationMs: durationMs, fail: fail };
  }

  let bookUrl = explicitBookUrl;
  let cfDetected = false;

  if (!bookUrl) {
    if (scripts.home) {
      const h = await execStep("home", scripts.home, []);
      if (h.fail) {
        steps.push({ step: "home", script: scripts.home, input: [], ok: false, status: h.fail.status, durationMs: h.durationMs, summary: h.fail.reason, detail: "" });
        if (h.fail.status === "NEEDS_HUMAN_CF") return finish("NEEDS_HUMAN_CF", "", "");
      } else if (Array.isArray(h.run.out) && h.run.out.length > 0) {
        const firstEntry = h.run.out[0];
        if (firstEntry && typeof firstEntry.script === "string" &&
            fs.existsSync(path.join(resolvedExtDir, "src", firstEntry.script))) {
          steps.push({ step: "home", script: scripts.home, input: [], ok: true, status: "PASS", durationMs: h.durationMs, summary: h.run.out.length + " tab(s)", detail: firstEntry.script });
          const tabInput = firstEntry.input != null ? String(firstEntry.input) : "";
          const tabStep = await execStep("home_list", firstEntry.script, [tabInput, "1"]);
          if (tabStep.fail) {
            steps.push({ step: "home_list", script: firstEntry.script, input: [tabInput, "1"], ok: false, status: tabStep.fail.status, durationMs: tabStep.durationMs, summary: tabStep.fail.reason, detail: "" });
            if (tabStep.fail.status === "NEEDS_HUMAN_CF") cfDetected = true;
          } else if (Array.isArray(tabStep.run.out) && tabStep.run.out.length > 0) {
            const firstBook = tabStep.run.out.find(function (x) { return x && (x.link || x.url); });
            if (firstBook) {
              bookUrl = resolveItemUrl(firstBook.link || firstBook.url, firstBook.host, sourceUrl);
              steps.push({ step: "home_list", script: firstEntry.script, input: [tabInput, "1"], ok: true, status: "PASS", durationMs: tabStep.durationMs, summary: tabStep.run.out.length + " item(s)", detail: bookUrl });
            } else {
              steps.push({ step: "home_list", script: firstEntry.script, input: [tabInput, "1"], ok: false, status: "FAIL", durationMs: tabStep.durationMs, summary: "NO_LINK_IN_LIST", detail: "" });
            }
          } else {
            steps.push({ step: "home_list", script: firstEntry.script, input: [tabInput, "1"], ok: false, status: "FAIL", durationMs: tabStep.durationMs, summary: "EMPTY_LIST", detail: "" });
          }
        } else if (firstEntry && (firstEntry.link || firstEntry.url)) {
          bookUrl = resolveItemUrl(firstEntry.link || firstEntry.url, firstEntry.host, sourceUrl);
          steps.push({ step: "home", script: scripts.home, input: [], ok: true, status: "PASS", durationMs: h.durationMs, summary: h.run.out.length + " item(s)", detail: bookUrl });
        } else {
          steps.push({ step: "home", script: scripts.home, input: [], ok: false, status: "FAIL", durationMs: h.durationMs, summary: "NO_USABLE_HOME_TAB", detail: "" });
        }
      } else {
        steps.push({ step: "home", script: scripts.home, input: [], ok: false, status: "FAIL", durationMs: h.durationMs, summary: "EMPTY_HOME", detail: "" });
      }
    }

    if (!bookUrl && !cfDetected && scripts.search) {
      const s = await execStep("search", scripts.search, [query, "1"]);
      if (s.fail) {
        steps.push({ step: "search", script: scripts.search, input: [query, "1"], ok: false, status: s.fail.status, durationMs: s.durationMs, summary: s.fail.reason, detail: "" });
        if (s.fail.status === "NEEDS_HUMAN_CF") return finish("NEEDS_HUMAN_CF", "", "");
      } else if (Array.isArray(s.run.out) && s.run.out.length > 0) {
        const firstBook = s.run.out.find(function (x) { return x && (x.link || x.url); });
        if (firstBook) {
          bookUrl = resolveItemUrl(firstBook.link || firstBook.url, firstBook.host, sourceUrl);
          steps.push({ step: "search", script: scripts.search, input: [query, "1"], ok: true, status: "PASS", durationMs: s.durationMs, summary: s.run.out.length + " item(s)", detail: bookUrl });
        } else {
          steps.push({ step: "search", script: scripts.search, input: [query, "1"], ok: false, status: "FAIL", durationMs: s.durationMs, summary: "NO_LINK_IN_SEARCH", detail: "" });
        }
      } else {
        steps.push({ step: "search", script: scripts.search, input: [query, "1"], ok: false, status: "FAIL", durationMs: s.durationMs, summary: "EMPTY_SEARCH", detail: "" });
      }
    }

    if (!bookUrl) {
      return finish(cfDetected ? "NEEDS_HUMAN_CF" : "FAIL", "", "");
    }
  }

  if (scripts.detail) {
    const d = await execStep("detail", scripts.detail, [bookUrl]);
    if (d.fail) {
      steps.push({ step: "detail", script: scripts.detail, input: [bookUrl], ok: false, status: d.fail.status, durationMs: d.durationMs, summary: d.fail.reason, detail: "" });
      return finish(d.fail.status, bookUrl, "");
    }
    const obj = d.run.out;
    if (!obj || typeof obj !== "object" || Array.isArray(obj) || !(obj.name || obj.title)) {
      steps.push({ step: "detail", script: scripts.detail, input: [bookUrl], ok: false, status: "FAIL", durationMs: d.durationMs, summary: "INVALID_OR_EMPTY_DETAIL", detail: "" });
      return finish("FAIL", bookUrl, "");
    }
    steps.push({ step: "detail", script: scripts.detail, input: [bookUrl], ok: true, status: "PASS", durationMs: d.durationMs, summary: String(obj.name || obj.title), detail: bookUrl });
  }

  let tocInput = bookUrl;
  if (scripts.page) {
    const p = await execStep("page", scripts.page, [bookUrl]);
    if (p.fail) {
      steps.push({ step: "page", script: scripts.page, input: [bookUrl], ok: false, status: p.fail.status, durationMs: p.durationMs, summary: p.fail.reason, detail: "" });
      return finish(p.fail.status, bookUrl, "");
    }
    const pages = p.run.out;
    if (!Array.isArray(pages) || pages.length === 0 || !String(pages[0] || "").trim()) {
      steps.push({ step: "page", script: scripts.page, input: [bookUrl], ok: false, status: "FAIL", durationMs: p.durationMs, summary: "EMPTY_PAGE_LIST", detail: "" });
      return finish("FAIL", bookUrl, "");
    }
    tocInput = resolveItemUrl(String(pages[0]), bookUrl, sourceUrl);
    steps.push({ step: "page", script: scripts.page, input: [bookUrl], ok: true, status: "PASS", durationMs: p.durationMs, summary: pages.length + " page(s)", detail: tocInput });
  }

  let chapUrl = "";
  if (scripts.toc) {
    const t = await execStep("toc", scripts.toc, [tocInput]);
    if (t.fail) {
      steps.push({ step: "toc", script: scripts.toc, input: [tocInput], ok: false, status: t.fail.status, durationMs: t.durationMs, summary: t.fail.reason, detail: "" });
      return finish(t.fail.status, bookUrl, "");
    }
    const chaps = t.run.out;
    if (!Array.isArray(chaps) || chaps.length === 0) {
      steps.push({ step: "toc", script: scripts.toc, input: [tocInput], ok: false, status: "FAIL", durationMs: t.durationMs, summary: "EMPTY_TOC", detail: "" });
      return finish("FAIL", bookUrl, "");
    }
    const picked = chaps.find(function (c) { return c && c.pay !== true && (c.url || c.link); }) ||
                   chaps.find(function (c) { return c && (c.url || c.link); });
    if (!picked) {
      steps.push({ step: "toc", script: scripts.toc, input: [tocInput], ok: false, status: "FAIL", durationMs: t.durationMs, summary: "NO_CHAPTER_URL", detail: "" });
      return finish("FAIL", bookUrl, "");
    }
    chapUrl = resolveItemUrl(picked.url || picked.link, picked.host || bookUrl, sourceUrl);
    steps.push({ step: "toc", script: scripts.toc, input: [tocInput], ok: true, status: "PASS", durationMs: t.durationMs, summary: chaps.length + " chap(s)", detail: chapUrl });
  } else {
    chapUrl = bookUrl;
  }

  if (!scripts.chap) {
    steps.push({ step: "chap", script: "", input: [chapUrl], ok: false, status: "FAIL", durationMs: 0, summary: "NO_CHAP_SCRIPT", detail: "" });
    return finish("FAIL", bookUrl, chapUrl);
  }

  const c = await execStep("chap", scripts.chap, [chapUrl]);
  if (c.fail) {
    steps.push({ step: "chap", script: scripts.chap, input: [chapUrl], ok: false, status: c.fail.status, durationMs: c.durationMs, summary: c.fail.reason, detail: "" });
    return finish(c.fail.status, bookUrl, chapUrl);
  }
  const check = validateChapterContent(extType, c.run.out, minTextLen);
  if (!check.ok) {
    steps.push({ step: "chap", script: scripts.chap, input: [chapUrl], ok: false, status: check.status, durationMs: c.durationMs, summary: check.reason, detail: "" });
    return finish(check.status, bookUrl, chapUrl);
  }
  steps.push({ step: "chap", script: scripts.chap, input: [chapUrl], ok: true, status: "PASS", durationMs: c.durationMs, summary: check.summary, detail: chapUrl });
  return finish("PASS", bookUrl, chapUrl);
}

async function main() {
  const argv = process.argv.slice(2);
  const noIcon = argv.indexOf("--no-icon") !== -1;
  let args = argv.filter(function (a) { return a !== "--no-icon"; });
  const explicit = extractServer(args);
  const cmd = args[0];

  if (cmd === "connect") {
    await resolveServer(explicit);
    return;
  }

  if (cmd === "e2e") {
    let query = "", timeoutMs = 45000, bookUrl = "", minTextLen = 50, jsonMode = false;
    const cleaned = [];
    for (let i = 1; i < args.length; i++) {
      const a = args[i];
      if (a === "--query") { query = args[++i] || ""; }
      else if (a === "--timeout") { timeoutMs = parseInt(args[++i], 10) || 45000; }
      else if (a === "--url") { bookUrl = args[++i] || ""; }
      else if (a === "--min-chars") { minTextLen = parseInt(args[++i], 10) || 50; }
      else if (a === "--json") { jsonMode = true; }
      else { cleaned.push(a); }
    }
    const extDir = cleaned[0];
    if (!extDir) {
      console.error("usage: node scripts/cli.js e2e <ext-dir> [--query kw] [--url bookUrl] [--timeout ms] [--min-chars n] [--json] [--server url]");
      process.exit(2);
    }
    const info = await resolveServerInfo(explicit, jsonMode);
    const res = await runE2e(info.server, extDir, {
      query: query,
      timeoutMs: timeoutMs,
      bookUrl: bookUrl,
      minTextLen: minTextLen,
      device: info.device,
    });
    if (jsonMode) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log("[e2e] " + res.extension + " (" + res.type + ") -> " + res.verdict);
      res.steps.forEach(function (st) {
        console.log("  - " + padStatus(st.step) + " " + padStatus(st.status) + " " + (st.summary || "") + (st.detail ? " @ " + st.detail : ""));
      });
    }
    process.exit(res.exitCode);
  }

  if (cmd === "testall") {
    // node vbook.js testall [ext1 ext2 ...] [--query tien] [--timeout 40000] [--json out.json]
    let query = "tien", timeoutMs = 45000, jsonOut = null;
    const qi = args.indexOf("--query"); if (qi !== -1) { query = args[qi + 1]; args.splice(qi, 2); }
    const ti = args.indexOf("--timeout"); if (ti !== -1) { timeoutMs = parseInt(args[ti + 1], 10); args.splice(ti, 2); }
    const ji = args.indexOf("--json"); if (ji !== -1) { jsonOut = args[ji + 1]; args.splice(ji, 2); }
    const explicitDirs = args.slice(1);
    const dirs = explicitDirs.length ? explicitDirs : listExtDirs();
    if (dirs.length === 0) {
      console.error("[testall] ERROR: no extensions found under extensions/<type>/<name>");
      process.exit(1);
    }

    let server = await resolveServer(explicit);
    console.log("[testall] " + dirs.length + " extensions, query=\"" + query + "\", timeout=" + timeoutMs + "ms");
    if (jsonOut) console.log("[testall] streaming results to " + jsonOut + " as each ext finishes");
    console.log("");

    const results = [];
    // Write JSON after every ext so a killed run still leaves partial results on disk.
    function flush() { if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 2)); }

    let consecutiveUnreach = 0;
    for (let i = 0; i < dirs.length; i++) {
      const extDir = dirs[i];
      let plugin, meta = {}, scripts = {};
      try {
        plugin = JSON.parse(fs.readFileSync(path.join(repoRoot(), extDir, "plugin.json"), "utf8"));
        meta = plugin.metadata || {}; scripts = plugin.script || {};
      } catch (e) {
        results.push({ ext: extDir, status: "BAD_PLUGIN", note: e.message });
        console.log(prog(i, dirs.length) + pad(extDir) + " BAD_PLUGIN   " + e.message);
        flush();
        continue;
      }
      const srcHost = hostOf(meta.source || "");
      // Prefer search (keyword-driven); some sites need a listing arg — fall back to home/genre.
      let script = scripts.search ? "search.js" : (scripts.home ? "home.js" : Object.values(scripts)[0]);
      let vararg = scripts.search ? [query, "1"] : [];
      let run = script ? await runScript(server, extDir, script, vararg, timeoutMs) : null;
      let cls = classify(run, srcHost);

      // UNREACHABLE handling: the local server drops under sustained load. On a timeout,
      // wait, re-probe /connect (recover a dropped server), and retry the same ext once.
      if (cls.status === "UNREACHABLE") {
        consecutiveUnreach++;
        await sleep(consecutiveUnreach > 2 ? 15000 : 5000);
        const rp = await probeServer(server);
        if (rp.ok) {
          run = await runScript(server, extDir, script, vararg, timeoutMs);
          cls = classify(run, srcHost);
        }
      }
      if (cls.status !== "UNREACHABLE") consecutiveUnreach = 0;

      const row = { ext: extDir, type: meta.type || "", source: meta.source || "", script: script, status: cls.status, note: cls.note };
      results.push(row);
      console.log(prog(i, dirs.length) + pad(extDir) + " " + padStatus(cls.status) + " " + (cls.note || ""));
      flush();
    }

    // Summary grouped by status.
    console.log("\n=== SUMMARY ===");
    const byStatus = {};
    results.forEach(function (r) { (byStatus[r.status] = byStatus[r.status] || []).push(r.ext); });
    Object.keys(byStatus).sort().forEach(function (s) {
      console.log(padStatus(s) + " (" + byStatus[s].length + "): " + byStatus[s].join(", "));
    });
    flush();
    if (jsonOut) console.log("\n[testall] wrote " + jsonOut);
    const hasHardFail = results.some(function (r) {
      return r.status === "CRASH" || r.status === "UNREACHABLE" || r.status === "BAD_PLUGIN" || r.status === "ERROR";
    });
    process.exit(hasHardFail ? 1 : 0);
  }

  const extDir = args[1];
  if (!cmd || !extDir) {
    console.error("usage: node .agents/skills/vbook-extensions/scripts/vbook.js <connect|install|build|test|testall|e2e> <ext-dir> [...] [--server <url>] [--no-icon]");
    process.exit(2);
  }

  // Resolve + confirm the target device first; every command runs against this server.
  const server = await resolveServer(explicit);

  if (cmd === "install") {
    const p = buildPayload(extDir, !noIcon);
    const res = await request("POST", new URL("/extension/install", server).toString(), p);
    const j = parseJson(res.text);
    if (res.status !== 200 || (j && j.code && j.code !== 200)) {
      die("install failed (" + res.status + "): " + res.text);
    }
    console.log("[install] OK  code=" + (j && j.code != null ? j.code : res.status));
  } else if (cmd === "build") {
    const outFile = args[2] || path.join(path.resolve(repoRoot(), extDir), "plugin.zip");
    const p = buildPayload(extDir, !noIcon);
    const res = await request("POST", new URL("/extension/build", server).toString(), p);
    const j = parseJson(res.text);
    if (res.status !== 200 || !j || j.code !== 200 || !j.data) {
      die("build failed (" + res.status + "): " + res.text);
    }
    fs.writeFileSync(outFile, Buffer.from(j.data, "base64"));
    console.log("[build] wrote " + outFile + " (" + fs.statSync(outFile).size + " bytes)");
  } else if (cmd === "test") {
    const script = args[2];
    if (!script) die("test needs a script name, e.g. detail.js");
    const vararg = args.slice(3);
    const p = buildPayload(extDir, false);
    p.input = JSON.stringify({ script: script, vararg: vararg });

    // Log exactly what we send so runs are reproducible.
    console.log("[test] script=" + script);
    console.log("[test] input=" + p.input);

    const res = await request("POST", new URL("/extension/test", server).toString(), p);
    const j = parseJson(res.text);
    if (res.status !== 200) {
      die("test HTTP " + res.status + ": " + res.text);
    }
    // Server shape: { code, log, data } on success; { code, log, message } on error.
    if (j) {
      if (j.log) console.log("[test] log:\n" + j.log);
      const out = j.data != null ? j.data : (j.message != null ? j.message : j);
      console.log("[test] output:\n" + (typeof out === "string" ? out : JSON.stringify(out, null, 2)));
      console.log("[test] code=" + j.code);
    } else {
      console.log("[test] raw:\n" + res.text);
    }
  } else {
    die("unknown command: " + cmd);
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DEFAULT_REQUEST_TIMEOUT_MS,
    MAX_RESPONSE_BYTES,
    listExtDirs,
    request,
    requestTimeout,
    resolveItemUrl,
    detectCloudflareChallenge,
    stripHtmlText,
    validateChapterContent,
    pickDefaultQuery,
    inspectStepFailure,
    runE2e,
    runScript,
    main,
  };
}

if (require.main === module) {
  main().catch(function (e) { die(e.message); });
}
