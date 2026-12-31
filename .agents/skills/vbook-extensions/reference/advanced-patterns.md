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
