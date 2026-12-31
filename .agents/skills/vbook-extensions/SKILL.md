---
name: vbook-extensions
description: Create, fix, test, audit, refactor, build, or install vBook extensions against the current engine API and ScriptExecutor runtime. Use for extension source, plugin.json, vBook REST testing, packaging, or installation.
---

# vBook extensions

Canonical, vendor-neutral skill for this repository. Resolve every linked path relative
to this file. This skill lives only under `.agents/skills/vbook-extensions/`; there is
no `.claude/` copy in this repo — never create one.

## Route the task

Read exactly one matching mode when source work or testing is requested:

- New extension or bare source URL → [CREATE](modes/create.md).
- Repair, domain/selector change, API migration, or feature change → [FIX](modes/fix.md).
- Read-only test of one extension/script → [TEST](modes/test.md).
- Repo-wide or named-subset health scan → [AUDIT](modes/audit.md).
- Behavior-preserving template alignment → [REFACTOR](modes/refactor.md).

Build/install-only requests need no mode: read [CLI](reference/cli.md), inspect the
target manifest, then perform only the requested operation. If the request is ambiguous
and the choice would change behavior, ask.

## Load only what the task needs

- Before creating or editing JavaScript/`plugin.json`, read
  [Runtime rules](reference/runtime.md) and the relevant portions of
  [extension-api.md](reference/extension-api.md).
- For type-specific fields/chains, read [Type contracts](reference/type-contracts.md).
- Before any test/build/install, read [CLI](reference/cli.md).
- When judging script output, use [Verify checklist](reference/verify-checklist.md).
- For OOM guards, Range backoff, fMP4/`sidx` remux, QR `chip` login, multi-provider
  danmaku, cursor guards, or multi-site aggregators, read
  [Advanced patterns](reference/advanced-patterns.md).
- For a non-UTF-8 charset (GBK/Big5) or font-encrypted chapter text, read
  [Handle difficult sites](#handle-difficult-sites) below before choosing a
  decoding strategy.
- Templates: the single canonical source is repo-root `templates/<type>/`
  (Qsang style: `var`, Vietnamese comments). The copy under
  `.agents/skills/vbook-extensions/templates/` is an identical mirror kept in
  sync with it — never edit one tree without syncing the other. Use only the
  selected type. Replace all placeholders and remove teaching comments
  before shipping.

The repo-root `extension-api.md` and `reference/extension-api.md` are the same current
contract. Keep them identical; when the contract changes, update both, then the
affected guidance and templates.

## Non-negotiable invariants

- Test, build, and install only through `scripts/vbook.js`; do not use MCP endpoints or
  hand-built REST payloads.
- Never infer permission to build, install, commit, push, delete, or publish from a
  request limited to review, docs, testing, or source edits.
- Reproduce before fixing. Verify returned data, not merely `code:0`.
- Use real URLs and live responses; do not guess selectors, hosts, IDs, or chained
  inputs.
- Preserve unrelated working-tree changes. Keep fixes scoped and refactors
  behavior-preserving.
- Scripts sit directly under `src/`; each runnable script exposes exactly one `execute`
  function. A script is at most 10 MB, `plugin.json` at most 2 MB, and an optional icon
  at most 5 MB.
- The current contract is authoritative. Do not copy patterns from known old-contract
  extensions without migrating them.

## Handle difficult sites

### Big5-encoded Traditional Chinese sources

- Detect first: check Content-Type / `<meta charset>` for `big5`. Note that
  `file` reports Big5 bytes as "ISO-8859 text" and a UTF-8 decode gives
  mojibake — confirm with a Big5 decode round-trip before concluding the
  site is Big5.
- Decode with `response.html('big5')` / `response.text('big5')` via a
  `lib/big5.js` copied from `lib/gbk.js` (same pattern: change the charset
  constant `"gbk"` → `"big5"` and `Accept-Language: zh-CN` → `zh-TW`).
  Inline it into `src/` at build time exactly like `gbk.js` (AGENTS.md §9).
- Do NOT create `lib/big5.js` in the repo yet: as of 27/11/2026 no accessible
  live novel site still serves Big5 — 6/6 live Traditional Chinese sites
  checked were UTF-8, and the two old Big5 candidates (lkong.net,
  myfreshnet.com) were unreachable. Big5 now lives mostly in old TXT files.
  Create the lib only when a live site returning real Big5 is found.
- Not yet verified end-to-end on the real vBook runtime: `response.html('big5')`
  is valid per the API contract (charset is a free parameter, same as
  `"gbk"`), and a byte-level Big5 round-trip passes, but no live site was
  available to prove it on-device. A device test with a synthetic Big5
  fixture is still pending (muse-teamwork task 392 §5); if it FAILS, record
  here that Big5 sites cannot be built instead of guessing a fallback.
- Do not confuse charset with rendering: 8book is UTF-8, not Big5 — its
  chapter content is JS-rendered (`#text` empty in static HTML), so it needs
  WebView, not a charset fix.

### Font encryption (custom webfonts / Private Use Area)

- Recognise it: the chapter page has `@font-face` plus an odd woff/woff2
  subset AND the chapter text in the DOM contains many Private Use Area
  characters (U+E000–U+F8FF) while still rendering correctly in a browser.
- Detection pattern (muse-teamwork task 107): strip tags, count PUA
  characters in the chapter text; more than 5% PUA means font-encrypted.
  Only live sample so far: fanqie — 6 `@font-face` blocks, PUA 150/446
  (34%), subset SourceHanSansSC 362 glyphs; full text gated behind APP/SVIP.
- Cannot be decoded inside an extension: the vBook runtime cannot parse
  fonts/cmap. When detected, fail with a clear Vietnamese error message
  (never silent empty content) and record the site as not buildable for
  full text.
- Negative sweep 27/11/2026 (task 1002): 9 sites checked — qidian, jjwxc,
  zongheng, 17k and faloo free chapters are plain text (0 PUA); ciweimao is
  JS-encrypted; tadu inserts junk characters in ads only; webnovel was
  blocked by Cloudflare 403 and is unverified. Fanqie remains the only live
  font-encryption sample.
- Encoding trap: when checking a Chinese site for PUA, decode as GBK first
  if UTF-8 gives mojibake — a UTF-8 mis-decode can fake PUA hits (faloo
  showed "PUA 10" under UTF-8, 0 under GBK) and hide chapter text (jjwxc).
- Do not call every anti-copy trick "font encryption": JS encryption
  (ciweimao), junk-character insertion (tadu, ads only), AES/DES blobs
  (qimao) are different mechanisms.

## Resources

- `templates/novel`, `chinese_novel`, `comic`, `audio`, `video`, `tts`,
  `translate`, `ai`, `forum` (repo root): complete scaffolds for each supported type.
- `scripts/vbook.js`: connection-aware REST CLI.
- `scripts/servers.example.json`: local server-list example; `servers.json` is
  per-machine and ignored.

Completion criteria and required verification are defined by the selected mode.
