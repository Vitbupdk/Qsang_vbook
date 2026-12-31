# Advanced Patterns Reference

Battle-tested patterns distilled for Rhino ES5 compatibility (`var`/`function` only) with exact reference implementations in this repository.

## 1. OOM Guard & Progressive Range Backoff (`track.js` / `video-media-helpers.js`)

- **Out-of-memory guard:** Always wrap video/audio `track.js` resolution in `try/catch` and check `isOutOfMemoryError(e)` (matches `OutOfMemoryError|Java heap space|Failed to allocate a \d+ byte allocation`). Never retry alternate CDNs on OOM — changing CDN cannot free Java heap; fail immediately with a clear Vietnamese message asking the user to reopen the episode.
  - Reference: `extensions/video/hongguo/src/track.js`, `templates/video/track.js`, `extensions/audio/zingaudio/src/track.js`.
- **Range backoff (`fetchRangeWithBackoff`):** For large progressive MP4 / CENC downloads, fetch in chunks (default `3 MiB`, safety cap `64 MiB`) with `If-Range` + `ETag`. On transient `408/429/500/502/503/504`, halve the chunk size (floor `256 KiB`) and resume from the last verified byte offset.
  - Reference: `lib/video-media-helpers.js`, `extensions/video/hongguo/src/cenc.js`.

## 2. Client-Side fMP4 Remux, `sidx` Parsing & Livestream Scoring

- **DASH `sidx` parsing (`parseMp4Sidx`):** Parse hex `sidx` box (`0x73696478`, version `0` and `1`) to compute `timescale`, `firstOffset`, and segment byte ranges (`{ offset, size, duration }`).
  - Reference: `lib/video-media-helpers.js`, `extensions/video/tramb/src/dash_hls.js`.
- **fMP4 box inspection & CENC remux (`parseMp4Boxes`):** When the player cannot play separate encrypted audio/video DASH tracks directly, inspect `ftyp`/`moov`/`moof`/`traf`/`tfhd`/`tfdt`/`trun`, strip `pssh`/`senc`/`saiz`/`saio`, ensure `tfhd` uses `moof`-relative offsets (`!(flags & 1)`), decrypt samples in-place, and emit clean HLS fMP4 segments.
  - Reference: `extensions/video/hongguo/src/dash.js`, `extensions/video/hongguo/src/cenc.js`.
- **Livestream priority scoring:** Score candidate streams (`http_hls` fMP4 > `flv` AVC > TS) so audio/radio rooms avoid stalling on TS playlists.
  - Reference: `extensions/video/tramb/src/live_play.js`.

## 3. Multi-Provider Danmaku & In-Ext Bing Translation

- **Parallel danmaku sources (`buildMultiProviderDanmaku`):** Return multiple selectable danmaku tracks (`Danmaku · Gốc` + `QT VietPhrase` / `Google` / `Bing`) in `track.danmaku` so users can switch live inside the player.
  - Reference: `lib/video-media-helpers.js`, `extensions/video/hongguo/src/danmaku.js`.
- **Bing Translator session caching:** Cache `params_AbusePreventionHelper` (`ig`, `iid`, `key`, `token`) in `cacheStorage` for ~50 minutes, and refresh once on `401/403` or `statusCode === 205` (with `localStorage.setItem(k, v, true)` for private state).
  - Reference: `extensions/video/tramb/src/danmaku.js`, `extensions/video/hongguo/src/translate.js`.

## 4. QR Login UI (`chip` + `#script=...` Dynamic Cover)

- Render a pure-JS QR matrix as a cover image routed via `#script=qr_cover.js`, and display interactive login controls (`Quét lại`, `Đăng xuất QR`, `Kiểm tra lại`) using `Response.success([{ id: "account", type: "chip", title, subtitle, items }])`.
- Always prioritize a user-supplied manual token in `config` over QR session storage, and store QR tokens via `isPrivate` storage.
- Dynamic secondary scripts referenced via `script: "browse.js"` or `#script=qr_cover.js` are recognized by `tools/cli/validate.js`.
  - Reference: `extensions/chinese_novel/jjwxc/src/qr.js`, `qr_encoder.js`, `qr_cover.js`, `auth.js`, `settings.js`.

## 5. Cursor-Loop Guard, Hybrid `posts.js`, `paragraph_comment.js` & Multi-Site Aggregators

- **Cursor-loop guard & composite `page` token:** For cursor-paginated APIs, throw/stop if `next === String(prevCursor)` to prevent infinite pagination loops; serialize multi-part cursor state (`JSON.stringify({ roots, offset, next })`) as the `page` token.
  - Reference: `extensions/novel/lofter/src/posts.js`, `extensions/forum/weibo/src/posts.js`.
- **Paragraph comments & hybrid `novel` + `posts`:** Expose `paragraph_comment.js` (`/para_review` with `hot_comments` + deduped `replies`) or hybrid `posts.js` alongside `detail`/`toc`/`chap`.
  - Reference: `extensions/chinese_novel/langgee/src/paragraph_comment.js`, `extensions/novel/lofter/src/posts.js`.
- **Multi-site aggregator:** Keep a declarative `ZHIHU_SOURCES` table (`sources.js`) + `config.SOURCE` selector, routing specialized sites to dedicated `gen_<site>.js` parsers and standard WordPress/HTML sites to a shared `gen_other.js`.
  - Reference: `extensions/novel/zhihutonghop/src/sources.js`, `home.js`, `chap.js`.
- **CSS `::before` pseudo-element deobfuscation:** When a site hides text inside `.class::before { content: "..." }`, fetch linked stylesheets, build a `pseudoMap`, and inline matched `<span class="..."></span>` nodes in `chap.js`.
  - Reference: `extensions/novel/zhihutonghop/src/chap.js` (`chapterMonkeyD`).

## 6. Comic Image Unscrambling (`Graphics2D`)

- When a comic host slices/shuffles page strips, pass the slice coordinates alongside the image URL (e.g. `"<imageUrl> <json-coords>"`) and route through an `image.js` script.
- In `image.js`, fetch `response.base64()`, call `Graphics.createImage(b64)` + `Graphics.createCanvas(w, h)`, reassemble strips with the 9-argument `canvas.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)`, and return `canvas.capture()`.
  - Reference: `extensions/comic/cuutruyen/src/image.js`.

## 7. WebView-Injected Modern JS Client (`BigInt` / `async` / `WebCrypto`)

- Rhino ES5 cannot parse `BigInt`, `async`/`await`, or browser `WebCrypto` / `WebSocket` APIs. When an upstream protocol requires them (e.g. `X25519` or `Noise_XX_25519_AESGCM_SHA256`), pack the browser-side client as an array of ES5 strings joined with `"\n"` and inject it into a hidden `Engine.newBrowser()` page so it reuses the page's authenticated cookies.
  - Reference: `Darkrai9x/vbook-extensions/muse-ai` (`client.js`).

## 8. Memory-Backed AI Translators (`localDatabase` + `localBook` + `reportApiKey`)

- Expose a dynamic `action.js` menu so users can run a book analyzer on the active book via `localBook.getInfo()` / `getTableOfContent()` / `getChapterContent(pos)`, store extracted character/glossary memory in `localDatabase` scoped by `(bookId, table)`, and inject that memory into translation prompts.
- Report per-key health (`"ok"`, `"quota"`, `"invalid"`) via `localConfig.reportApiKey(key, status, message)` so vBook automatically rotates user key groups.
  - Reference: `Darkrai9x/vbook-extensions/gemini-translate` (`action.js`, `analyze-memory.js`, `prompts.js`).

## 9. Sandboxed JS Evaluation (`Script.execute` Instead of `eval`)

- Never use `eval(...)`. When a site serves chapter text as a JS snippet assigning a variable (e.g. `var cctxt = "...";`), execute it safely through the engine sandbox: `Script.execute(code + "\nfunction getTxt() { return cctxt; }", "getTxt", "")`.
  - Reference: `Darkrai9x/vbook-extensions/dizishu` (`chap.js`).

## 10. Zero-Key Local RAG AI (`llms.txt` / `llms-full.txt`)

- For documentation or knowledge-base assistants (`type: "ai"`) that need zero LLM API keys, fetch and cache the target site's `/llms.txt` and `/llms-full.txt` (e.g. GitBook docs), score sections locally in `chatStream`, and emit tokens via `ai.emitToken(...)`.
  - Reference: `kychitoge_vbook-ext/extensions/ai/vbook_hdsd` (`kb.js`, `chat_stream.js`).

## 11. Transport Layer & Diagnostic Actions (`transport.js`, `check_status.js`, `clear_cache.js`)

- For proxy- or gateway-backed extensions, isolate header signing, endpoint fallback, and timeout handling in a dedicated `transport.js` helper, and pair it with static diagnostic actions (`check_status.js`, `clear_cache.js`) plus a separate `settings.js` so users can inspect proxy health and reset cache without editing `config.js`.
  - Reference: `kychitoge_vbook-ext/extensions/novel/sangtacviet-proxy`.

## 12. Sitemap-Based Search & Lazy Per-Story Cache

- When a site exposes no search endpoint (or blocks search), fetch and cache `sitemap.xml` in `cacheStorage`, filter story slugs locally by query, slice one page (`SEARCH_PAGE_SIZE = 12`), and lazily fetch + cache per-slug metadata (`title`, `cover`) only for visible results.
  - Reference: `ustaezav_vbook-ext/truyenc` (`config.js`, `search.js`).

## 13. Deterministic Band-Permutation Comic Unscramble (`Graphics2D`)

- For comic hosts that shuffle horizontal image bands using a deterministic key (rather than returning per-page JSON coordinates), compute `{ bands, height, perm }` from the key + image height, reassemble with `Graphics.createCanvas` + `drawImage(img, 0, i * h, w, h, 0, perm[i] * h, w, h)`, and wrap in `try/catch` falling back to the original image.
  - Reference: `ustaezav_vbook-ext/damconuong` (`image.js`).

## 14. XOR-Head Cover Unscrambling (`#script=cover.js` + Magic Check)

- When a CDN XORs the first `N` bytes (e.g. `100`) of cover images with a fixed key, append `#script=cover.js` via `coverScriptUrl(...)`, check base64 image magic bytes (`isImageBase64`: JPEG/PNG/WebP/GIF), pass plain images through untouched, and unscramble XOR'd covers in-place via `unscrambleXorHeadBase64(b64, key, 100)` (returning bare base64, no `Response`, no `data:` prefix).
  - Reference: `lib/decrypt-helpers.js`, `ustaezav_vbook-ext/2048ai` (`cover.js`).

## 15. WebView `localStorage` → JWT Bearer Bridge & Negative Caching

- `fetch()` automatically replays cookies, **not** SPA `localStorage` JWT tokens. To authorize `/api/v1` calls for logged-in users:
  1. Launch `Engine.newBrowser()` with `browser.block([".*\\.(png|jpe?g|gif|webp|svg|woff2?)(\\?.*)?$"])`.
  2. Run `browser.callJs(...)` to read `localStorage.getItem('access_token')` (or `auth-storage` JSON) and push it to native via `_callNativeFunction(JSON.stringify(['putVariable', key, String(token)]))`, then read via `browser.getVariable(key)` (or use `browserCaptureVariable` in `lib/decrypt-helpers.js`).
  3. Check JWT expiry with `readJwtExpMs(token)` and record a 60-second negative cache (`no_token_at`) so guest users opening locked chapters do not trigger repeated WebView launches.
  - Reference: `lib/decrypt-helpers.js`, `ustaezav_vbook-ext/alicesw` (`config.js`).

## 16. Zero-Dependency `inflate` (Raw DEFLATE) & Invisible-Char Stripping

- When legacy chapters return `base64(zlib(deflate(html)))`, use a compact pure-ES5 canonical Huffman raw-DEFLATE inflater (~240 lines) instead of bundling full `pako`.
- Strip anti-scrape zero-width & directional Unicode markers (`[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]+`) with `stripInvisibleChars(html)` from `lib/decrypt-helpers.js`.
  - Reference: `lib/decrypt-helpers.js`, `ustaezav_vbook-ext/alicesw` (`inflate.js`, `chap.js`).
