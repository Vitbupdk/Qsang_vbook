# Qsang_vbook — Quy tắc nhà (AGENTS.md)

Repo extension vBook (`Vitbupdk/Qsang_vbook`). Branch mặc định: **`main`** (mọi URL `raw.githubusercontent.com` trong registry phải khớp `main`).

## 1. Quy trình & Skill bắt buộc
- Mọi việc tạo, sửa, test, audit, refactor, build/cài extension phải qua **`.agents/skills/vbook-extensions/SKILL.md`**, và chỉ đọc **1** file `modes/` phù hợp (`create`/`fix`/`test`/`audit`/`refactor`).
- Hợp đồng API duy nhất: `extension-api.md` ≡ `.agents/skills/vbook-extensions/reference/extension-api.md`. Sửa hợp đồng phải cập nhật cả 2 bản giống hệt (so md5) rồi mới cập nhật skill/template. Không tự suy diễn API.

## 2. CLI một cửa (`scripts/cli.js`), `src/` & Registry
- Test/build/install chỉ chạy qua `scripts/cli.js` (`npm run validate`, `build`, `build-catalog`, `connect`, `test`, `testall`, `install`). Không đóng zip tay, không sửa tay trong `plugin.zip`. Không suy ra quyền build/install/commit/push từ yêu cầu chỉ hỏi review/docs/source.
- **`src/` là nguồn sự thật duy nhất.** `plugin.zip` do CLI build từ `src/` và **commit kèm** (`.gitignore` chỉ chừa `extensions/**/plugin.zip`; không commit zip tạm nào khác).
- **`plugin.json` ở root sinh tự động** qua `build-catalog` — không sửa tay. Khi sửa một nguồn: bump version ở cả `extensions/<loại>/<tên>/plugin.json` lẫn registry gốc và rebuild `plugin.zip`.
- `lib/` ở root chỉ là nguồn mẫu; `load('file.js')` không đệ quy, bước build inline file lib vào `src/` và `validate` kiểm tra md5 khớp bản gốc ở `lib/`.

## 3. Quy tắc cứng cho mọi extension
1. Có `config.js` (không hardcode domain, ưu tiên danh sách mirror + `fetchWithFallback`) và đủ vòng đời `home`/`genre`/`search`/`detail`/`toc`/`chap` (+ `page` nếu phân trang).
2. Mọi file trong `src/` (kể cả lib đã inline) phải nằm trong script map hoặc được `load()` hợp lệ — không để file mồ côi.
3. Lỗi trả `Response.error` kèm thông báo tiếng Việt, không `return null`.
4. `locale` chuẩn: `vi_VN`/`zh_CN`/`ja_JP`/`en_US`/`zh_TW`; `type` chuẩn theo `extension-api.md` (`novel`, `chinese_novel`, `comic`, `video`, `audio`, `translate`, `tts`, `ai`).
5. Không `encrypt: true` mặc định; **tuyệt đối không** commit token/cookie/JWT/mật khẩu thật; không đưa NSFW vào catalog chung.
6. Ưu tiên API chính thức; tuân thủ nghiêm **Rhino ES6** (cấm arrow function, `async/await`, template literal, `?.`, `??`, spread, `.flat()`), mọi script thực thi có `function execute(...)`.
7. `home.js` chỉ trả tab tĩnh trỏ về list script (`book.js`/`search.js`), không fetch trang chủ `/`.
8. Không xoay User-Agent mặc định (nhất là site sau Cloudflare challenge).
9. Pacing chống rate-limit: 1 req/lần/host qua `rateLimitDelay()`/`pacedFetch()`, không bắn song song; 429/405/503 backoff tối đa 3 lần; 405/429 ghi `setCooldown` và không dùng browser fallback.
10. **CẤM viết `load('...')` trong comment** ở mọi file `src/*.js` và `lib/*.js` (viết tên trần như `file crypto.js`).
11. `test.json` (fixture máy thật) tách riêng `health.json` (fixture nhẹ CI); cấu hình & phân loại `BLOCKED`/`DEGRADED` giữ đúng chuẩn `validate`.

## 4. Attribution & License
- Trường `"author"` chuẩn duy nhất: `"author": "MuseAi"` (mọi `ref: ...` đưa xuống `description`). Giữ attribution code mượn (`vbook_duongden` cần đọc `LICENSE` trước); repo dùng **MIT License**.

> **Chi tiết kỹ thuật (`validate`, Rhino linter, `lib-inline`, bài học sự cố, `health.json`, CI):** xem [.agents/skills/vbook-extensions/reference/repo-rules.md](.agents/skills/vbook-extensions/reference/repo-rules.md).