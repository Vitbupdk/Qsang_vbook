# Qsang_vbook — Tài Liệu Chi Tiết Quy Tắc & Lịch Sử Vận Hành

> Tài liệu tham chiếu tách từ `AGENTS.md` để giảm token nền. Đọc file này khi cần kiểm tra chi tiết linter, `lib-inline`, `health.json`/`test.json`, hoặc bài học xử lý lỗi thực tế.

## 1. Chi Tiết Kiểm Tra Của `validate` (Trước Mỗi Lần Build)
- **Catalog ≡ đĩa:** mọi thư mục nguồn trong `extensions/` đều phải có mặt trong `plugin.json` ở root, và mọi mục trong catalog phải tồn tại trên đĩa (tránh để nguồn mồ côi).
- **JSON & khóa chuẩn:** kiểm tra mọi file JSON hợp lệ, không typo khóa (`locale`, không dùng `locate`/`local`).
- **Khớp version & branch:** version trong `extensions/<loại>/<tên>/plugin.json` khớp với `plugin.json` ở root; mọi URL registry (`raw.githubusercontent.com`) dùng đúng branch `main`.
- **Linter Rhino ES6 (`tools/cli/validate.js`):** quét `src/*.js` và `lib/*.js` sau khi tách comment (`//`, `/* */`), chuỗi, và regex literal bằng state machine:
  - Cấm arrow function, `async/await`, template literal, `?.`, `??`, spread, `.flat()`, numeric separators (`1_000`), Java interop (`java.*`/`Packages.*`), named regex capture groups, và regex lookbehind.
  - Cảnh báo (không fail) khi còn dùng legacy `Http.get`/`Http.post`/`Http.fetch`.
  - Hỗ trợ `locale: "global"`, kiểm tra `manifest.actions.*.script`, phát hiện xung đột `script.config === "config.js"` với `load('config.js')`, chỉ bắt buộc `function execute(...)` trên script chạy được (bỏ qua helper được `load()`).
  - File được `load()` không được `load()` thêm file khác (không đệ quy); cấm `load('...')` trong comment.
- **Kiểm tra cú pháp, md5 & đồng bộ repo:** chạy `vm.Script` ngay trong tiến trình (~200 ms cho toàn bộ ~1.800 file, thay cho spawn `node --check`), đối chiếu md5 file `lib` inline trong `src/` khớp bản gốc ở `lib/`, kiểm tra `extension-api.md` root ≡ skill reference và cảnh báo nếu `templates/` lệch.

## 2. Bài Học Thực Tế Sau Các Sự Cố (Quy Tắc 6.9 – 6.12)
- **6.9 — `home.js` chỉ trả tab tĩnh, không fetch (`novels.com.tw`, 2026-11-06):** App chạy tab đầu tiên ngay khi mở extension; nếu fetch ở `/` lỗi sẽ chặn cả trang chủ. Hãy để tab trỏ về `book.js` / `search.js` với input là đường dẫn danh sách (`/nosort/...`, `/quanben/nosort/...`).
- **6.10 — Không xoay User-Agent mặc định (`novels.com.tw`, 2026-11-06):** Cloudflare gắn cookie `cf_clearance` với UA của trình duyệt đã qua xác minh; xoay UA sẽ bị HTTP 403 ngay cả khi đã vượt challenge trong app. Chỉ đổi UA khi site cụ thể chứng minh cần, và không bao giờ xoay sau Cloudflare challenge.
- **6.11 — Pacing chống rate-limit (`qimao.com` HTTP 405, 2026-11-09):** 1 request/lần/host, gọi `rateLimitDelay()` (`lib/rate-limit.js`) trước mỗi request, không bắn song song cùng host. Dùng `pacedFetch()` thay `fetchPage()` (trả `{ok, status, res, ...}`) để phân biệt 405 với lỗi mạng. Gặp 429/405/503 thì backoff hàm mũ + jitter tối đa 3 lần rồi dừng; gặp 405/429 thì ghi `setCooldown` và **không** dùng browser fallback (cùng IP, vô ích). Thông báo lỗi trả về cần nêu rõ `"đang tạm chặn, thử lại sau X phút"` (`rateLimitErrorMessage`). Khi test máy thật, giữ khoảng cách ≥ 2–3 giây/request với host nhạy cảm.
- **6.12 — Không viết `load('...')` trong comment (`Sáng Tác Việt v7` & `lib/rate-limit.js`, 2026-11-10):** Runtime vBook và build scanner (`tools/cli/build.js`, `findLoads`) quét cả comment nên `load('...')` trong chú thích gây lỗi `UniqueTag cannot be cast to Function` (code 403) hoặc inline nhầm file lib vào zip. Khi nhắc tới file lib trong comment, viết tên file trần (vd. `file crypto.js`).

## 3. Cơ Chế `plugin.zip` & `lib-inline`
- **`plugin.zip` commit kèm:** App vBook cài từ `raw.githubusercontent.com/.../extensions/<loại>/<tên>/plugin.zip`, nên `.gitignore` chặn `*.zip` nhưng chừa `extensions/**/plugin.zip`. Sau mỗi thay đổi trong `src/` phải rebuild zip qua `scripts/cli.js`; `validate` đối chiếu nội dung zip khớp `src/` (`plugin.json` + `src/*.js` + file lib đã inline). Không commit zip thử/tạm nào khác.
- **`lib-inline` (`lib/` ở root chỉ là nguồn mẫu):** `load('file.js')` của runtime vBook là text substitution chỉ load file ở top-level `src/` cùng extension, không đệ quy. Bước build copy/inline file lib cần thiết vào `src/`; trong `src/`, file lib copy vào phải có mặt trong script map hoặc được `load()` từ một script hợp lệ (không để file lib mồ côi).
- **Helper mới trong `lib/` (bổ sung 2026-12):**
  - `lib/decrypt-helpers.js`: `decryptXorBase64`, `decryptAesCbc`, `decryptAesGcm` (chuẩn `extension-api.md` `{ ciphertext, tag }`), `detectPuaRatio`, `decodePuaFont`, `coverScriptUrl`, `browserCaptureVariable`.
  - `lib/video-media-helpers.js`: `buildClearKeyDrm`, `buildSegmentedDanmaku` (`{index}`/`{start}`/`{end}`), `buildDanmakuSource`, `buildNativeVideoTrack`.

## 4. Mirror Failover, `test.json` vs `health.json` & CI Hàng Ngày
- **Mirror failover:** `config.js` mẫu lưu danh sách mirror theo thứ tự ưu tiên; `fetchWithFallback()` trong `lib/fetch-helpers.js` thử lần lượt và nhớ mirror đang chạy.
- **Hai loại fixture (không trộn lẫn):**
  - `test.json` (golden fixture): `{script, input, expect: {contains, minItems}}` chạy trên máy thật qua developer server.
  - `health.json` (fixture nhẹ cho CI): `{"cases": [{"name"?, "url", "pattern"?}]}` (chấp nhận mảng trần). Probe GET `url`, theo tối đa 5 redirect, kiểm `pattern` (regex case-insensitive trên mẫu tối đa 512 KB), hard timeout 10s/lần thử, retry lỗi mạng/5xx tối đa 1 lần.
- **Phân loại trạng thái `scripts/health-check.js`:** `HEALTHY` / `MOVED` (redirect khác origin hoặc kẹt 3xx) / `DEGRADED` / `BROKEN` / `NO_SOURCE` / `UNKNOWN` / `BLOCKED`.
  - `BLOCKED` (HTTP 403 từ WAF/Cloudflare trên IP CI hoặc lỗi TLS handshake trên runner Node): vẫn ghi vào `health-check-failures.json` (đã gitignore) nhưng **không** tính vào `failedCount` của job `auto-issue`; kiểm tra tay bằng trình duyệt/máy thật.
  - Probe exit 1 khi có nguồn không `HEALTHY`; `STATUS.md` do job `status` sinh.
- **Workflow CI:**
  - `validate.yml` (mỗi push/PR vào `main`): `validate` + `build-catalog --check` + `git diff --exit-code plugin.json`.
  - `health-check.yml` (hàng ngày 00:00 UTC + chạy tay): `validate-build` chạy probe; `auto-issue` mở/tránh trùng issue theo tiêu đề cố định `[Health-check] Có nguồn vBook bị lỗi / đổi giao diện`. `testall` thiết bị thật chỉ chạy tay khi có `VBOOK_SERVER`.

## 5. Attribution & License Chi Tiết
- Giữ attribution cho code mượn từ repo khác (bảng đầy đủ trong `README.md`), không ghi tác giả `MuseAi` cho code copy.
- Trong các repo tham khảo ngoài, `duongden/vbook` (`LICENSE`) dùng **GNU GPL v3.0 (copyleft)** — không copy code hoặc asset nhị phân từ `duongden/vbook` vào repo MIT; chỉ được viết lại sạch (clean-room MIT).
- Repo dùng **MIT License** (`LICENSE` ở root, copyright Dương Nguyễn Quốc Sáng, 2026); `package.json` và `README.md` phải ghi khớp `MIT`.