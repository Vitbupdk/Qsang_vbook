# vBook Local Bridge

Extension dịch truyện cho app **vBook (Android)** (`type: "translate"`) kết hợp **Local HTTP Bridge** chạy cục bộ (`127.0.0.1:18765`, thuần Python 3 stdlib, 0 dependency ngoài).

## Thành phần

- `extension/`: mã nguồn vBook Translate Extension (`plugin.json`, `icon.png`, `src/*.js`).
- `bridge/`: HTTP server (`ThreadingHTTPServer`), SQLite `WAL` cache, in-flight request coalescing, glossary 3 tầng (`global` < `book` < `vBook payload`), chunker trọng số CJK, validator/sửa Hán sót, adapters (`gemini`, `openai_compat`, `antigravity`, `mock`).
- `scripts/bridge_ctl.sh`: quản lý chạy nền `start | stop | restart | status | logs`.
- `scripts/build_extension.py`: kiểm tra manifest + cú pháp JS (`node --check`) và đóng gói `dist/plugin.zip`.
- `scripts/vbook_dev_push.py`: kiểm thử và cài nóng extension qua **vBook Developer Server**.
- `tests/`: Python `unittest` (unit + HTTP E2E) và Node JS runtime harness (`tests/test_extension_js.mjs`).

## 1. Cấu hình & chạy Local Bridge

```bash
cd /data/user/0/com.agy/files/workspace/one/vbook-local-bridge
cp config.example.json config.json
```

Chỉnh `config.json` (hoặc truyền biến môi trường `GEMINI_API_KEYS`, `OPENAI_API_KEY`, `VBOOK_BRIDGE_TOKEN`, `VBOOK_BRIDGE_DEFAULT_PROFILE`), sau đó khởi động:

```bash
chmod +x scripts/bridge_ctl.sh
./scripts/bridge_ctl.sh start --wake-lock
./scripts/bridge_ctl.sh status
```

Chạy trực tiếp foreground để xem log:

```bash
python3 -m bridge --config config.json
```

Các endpoint chính:

- `GET /health`
- `GET /models`
- `GET /styles`
- `POST /translate`
- `GET /glossary/{book_id}`, `PUT /glossary/{book_id}`, `DELETE /glossary/{book_id}`
- `GET /cache/stats`, `DELETE /cache?book_id=...` (hoặc `?cache_key=...`, `?all=true`)

## 2. Build & cài Extension vào vBook

### Đóng gói `dist/plugin.zip`

```bash
python3 scripts/build_extension.py
```

### Cài nóng qua vBook Developer Server

Bật Developer Mode trong app vBook để lấy `http://<ip>:<port>` (thường là `http://127.0.0.1:8080`), sau đó:

```bash
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 connect
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 test language.js
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 test model.js
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 test style.js
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 test translate.js \
  --args '["第一章 初入七玄门\n韩立抬头望向山门。", "zh-CN", "vi", "chapterContent", "mock", "huyen-huyen"]'
python3 scripts/vbook_dev_push.py --dev-url http://127.0.0.1:8080 install
```

Hoặc nạp thủ công file `dist/plugin.zip` trong app vBook.

## 3. Chạy kiểm thử

```bash
python3 -m unittest discover -s tests -v
node tests/test_extension_js.mjs
python3 scripts/build_extension.py
```
