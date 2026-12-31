# CREATE mode

Create and verify one extension end to end. Before editing, read
`reference/runtime.md`, `reference/type-contracts.md`, the relevant API sections, and
the selected repo-root `templates/<type>/`. Before testing, read `reference/cli.md` and
`reference/verify-checklist.md`. Follow phases in order.

## Phase 0 — scope the site

1. Fetch the target URL (WebFetch or `curl`).
2. Determine `type`: `novel` / `chinese_novel` / `comic` / `audio` / `video` / `news` /
   `forum` / `tts` / `translate` / `ai`.
3. Collect real sample pages: one real **detail** page URL, one real **chapter/episode**
   page URL reachable from it. `tts`/`translate`/`ai` need none.
4. If only given a homepage, ask for a detail-page URL, or fetch the homepage and click
   through to one yourself.

## Phase 1 — scaffold

1. Copy only repo-root `templates/<type>/` into the extension's target folder.
2. Fill `plugin.json.metadata`: `name`, `author` (`"MuseAi"` per `AGENTS.md`), `source`,
   `regexp` (must match the real detail-page URL — verify against a complete detail URL),
   `locale` (`vi_VN`/`zh_CN`/`ja_JP`/`en_US`/`zh_TW`, or `"global"` for `ai`/`tts`/`translate`),
   `type`, `nsfw`, `encrypt: false`.
   - When `config.js` is the shared site library, name the dynamic settings script
     something else (e.g., `"config": "settings.js"` in `plugin.json.script`) to avoid
     collision.
   - Declare static one-click buttons under `manifest.actions` (`{ "<key>": { name, description, script } }`),
     or dynamic ones via `"action": "action.js"`.
3. Set `config.DOMAIN.default` to the **exact same URL** as `metadata.source`
   (`BASE_URL` in `config.js` traces back to this value) — the two must never diverge.
   For content sources, keep `config.DOMAIN.default == metadata.source`.
4. Cross-check `reference/extension-api.md`'s "Required scripts per type" table. Drop any
   `plugin.json.script` key (and file) the site genuinely can't support. Keep everything
   else, including optional ones. Keep `page` only for paginated TOCs.
   - `comic` only: the per-chapter image list is **required** — `page.js` and `chap.js`
     are its two alternative implementations (both ship in the template). Check whether
     the site has a separate page-list endpoint or the chapter page itself lists all
     images, pick the matching one, delete the other file and its `plugin.json.script`
     key. Exactly one must remain — never both, never neither.
5. `icon.png` — **mandatory, every extension ships one**. Real site logo/favicon, not a
   placeholder. Prefer apple-touch-icon/og:image/logo asset over favicon.ico. Resize to
   200x200 if the source is larger, keep it decodable and under 5 MB. The file must
   exist at `<ext-dir>/icon.png` before the final install — an install without it (or
   run with `--no-icon`) leaves the extension iconless in the app.

## Phase 2 — write → test → fix, one script at a time

Order:

1. `detail.js` (or the type's primary script)
2. `toc.js` (with optional `page` first when the TOC is paginated)
3. Per-chapter content: `chap.js` / `page.js` / `track.js`
   - **video/audio is a `chap`→`track` chain** (see `reference/extension-api.md`).
     `chap.js(episodeUrl)` returns the episode's server list `[{title, data}]` (one entry
     per source button; single-server sites return a one-element list). `track.js(data)`
     then resolves the chosen `data` to the playback object. Test both: `chap` first
     (get a real server `data`), then `track` with that `data`.
   - **audio differs from video on five points** — `chap` is required (not optional),
     only the first `chap` entry is ever used (no source picker), `chap` must return an
     array/object not a bare URL string, `track` must resolve `native` (no
     `auto`/`webview` path), and `detail.js`'s `format` must be `"album"` (playlist) or
     `"audio"` (single track). Lyrics ride on `track.js`'s `lyrics` field (prefer an LRC
     url so the pane syncs), never `subtitles`. Read the audio-chain section of
     `reference/extension-api.md` before writing one.
   - `track.js`: **always try to resolve the real direct stream first** (`.m3u8`/`.mp4`)
     and return `type: "native"`. If `data` is a 3rd-party embed URL, fetch it and grab
     the stream from the page (regex the `.m3u8`/`.mp4`, or the `file:`/`sources:` key).
     When direct resolution is genuinely too hard (obfuscated/JS-built links, DRM,
     per-request tokens), fall back to **`type: "auto"`** (pass the embed URL as `data`,
     let the app sniff the stream) — prefer `auto` over `webview`. Only use
     `type: "webview"` (resolve in a headless page) if `auto` also can't play it. Order:
     `native` → `auto` → `webview`.
4. `search.js` (add optional `filter.js` when the site has sort/status filters — `search.js`
   receives a 3rd JSON string arg `filters`, always parse with `JSON.parse(filters || "{}")`)
5. `home.js`, `genre.js`, `explore.js` (per section, static `items` or dynamic
   `script`/`input` to match the site; test each section script with its `input` and
   page `""`)
6. `similar.js`, `comments.js` (if `detail.js` references them)
7. `forum`: `posts.js` (+ `list.js` / `search.js`, optional `settings.js` for customizable tabs).
   `news`: `article.js` (+ at least one list source).
8. `tts`: `voice.js` then `tts.js`. `translate`: `language.js` then `translate.js`.
   `ai`: `chatStream.js` (add `"image_input": true` when images are supported; emit
   reasoning via `ai.emitStatus(JSON.stringify({ type: "reasoning", text }))`; never
   re-call tools returning `error: "denied"` or `"disabled"`).
9. Shared helpers: use `file video-media-helpers.js` for ClearKey DRM (`buildClearKeyDrm`),
   segmented danmaku (`buildSegmentedDanmaku` with `{index}`/`{start}`/`{end}`), multi-source
   danmaku (`buildMultiProviderDanmaku`), progressive Range backoff (`fetchRangeWithBackoff`
   with `If-Range`/`ETag`), MP4/DASH box parsing (`parseMp4Boxes`, `parseMp4Sidx`), and
   `isOutOfMemoryError` guards in `track.js` (never retry CDNs on Java heap OOM). Use
   `file decrypt-helpers.js` for XOR/AES-CBC/AES-GCM/PUA font decoding/`#script=cover.js`/
   `browserCaptureVariable`, and `localStorage.setItem(k, v, true)` (`isPrivate`) for
   internal state/tokens/cooldowns. Dynamic secondary scripts referenced via
   `script: "browse.js"` or `#script=qr_cover.js` are valid alongside `script` map.
   For paginated cursor APIs (`lofter`/`weibo`), guard against infinite loops when
   `next === String(prevCursor)` and serialize complex state (`{ roots, offset, next }`)
   as the `page` token. For multi-site aggregators (`zhihutonghop`), route via a
   declarative `sources.js` table + `config.SOURCE`. For CSS `::before { content: "..." }`
   obfuscation in chapters, fetch linked stylesheets and inline matched `<span class="...">`
   text. Never write `load(...)` inside comments.

For each script:

1. **Write** selectors from the real fetched HTML — never guess a class/id. Apply every
   constraint in `SKILL.md`. Save the file before testing (the CLI reads from disk).
2. **Run** `node .agents/skills/vbook-extensions/scripts/vbook.js test <ext-dir> <script>.js <arg1> <arg2> ...`
   (args in documented order, all strings). It calls `/connect` first (prints the
   target device), then logs the input and the `{code,log,data}` output. See the CLI
   section in `SKILL.md`.
3. **Verify `data` against the shared standard in `reference/verify-checklist.md`** —
   `code:0` alone is not a pass. All checks hold → script done, move to the next. Any
   fail → read `log`, fix precisely, re-run step 2.
4. **Escalate after ~3 fix/retest cycles without progress**:
   - For a `url`-receiving script: check for the trailing-`/`-stripped case (the app
     strips a trailing `/` from URL args at runtime — see `reference/runtime.md`).
   - Re-fetch the live page, re-diff selectors.
   - Check if content is JS-rendered — switch to `Engine.newBrowser()`.
   - Check if the site needs a bypass for a bot check — re-check the runtime doc's
     browser-fallback guidance instead of guessing a bypass pattern.

Do not move to the next script while the current one fails.

## Phase 3 — package

Once every mandatory and kept-optional script passes:

1. Strip the template's teaching comments from every script (see the Templates section
   in `SKILL.md`) — keep only comments documenting non-obvious site-specific logic you
   added.
2. Summarize what was built and what was dropped as unsupported.
3. Confirm `<ext-dir>/icon.png` exists (200x200 preferred) — the final install must
   carry it. Never ship the final install with `--no-icon`; that flag is for fast
   iteration probes only.
4. Add `test.json` (golden fixture for device runs) and `health.json` (lightweight CI
   probe), then run offline `node scripts/cli.js validate`, `node scripts/cli.js build <ext-dir>`,
   and `node scripts/cli.js build-catalog`. Ask before running install on a live device
   via `node .agents/skills/vbook-extensions/scripts/vbook.js install <ext-dir>`.

## Done criteria

Every script in the final `plugin.json.script` passes `vbook.js test` with correctly-shaped,
verified data. No script violates a `SKILL.md` constraint. `<ext-dir>/icon.png` exists
and the final install was run **without** `--no-icon`.
