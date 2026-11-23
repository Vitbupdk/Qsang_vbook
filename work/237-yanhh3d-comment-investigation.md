# Task 237 — Điều tra lỗi bình luận chỉ hỏng ở YanHH3D (WIP)

- Agent: muse-1
- Claim: 2026-11-22 21:58:54 +07:00 (hạn 23:58:54)
- WIP đầu tiên: 2026-11-22 ~22:11 +07:00 (đúng PROTOCOL §2.4, trong 15 phút)
- Hiện tượng (Anh báo 21:42 22/11): YanHH3D xem phim OK nhưng bình luận tải lỗi — cả 4 mục "Bình luận" trên trang chi tiết đều hiện nút "Tải lại". 21:48 Anh xác nhận chỉ bị ở YanHH3D, nguồn khác bình thường.

## Đã kiểm chứng (22/11 ~22:11 +07)

- Chống trùng §3: chỉ task 237 làm việc bình luận YanHH3D; task 230 chỉ nhắc YanHH3D ở mục kiểm chứng Play. STATUS.md xác nhận 237 làm sau 231/232 (cả hai đã ở review).
- Đọc nguyên văn `extensions/video/yanhh3d/src/detail.js`: trả về name/author/cover/description/detail/url/type/format/ongoing/genres/suggests — KHÔNG có trường bình luận nào.
- `track.js`: chỉ xử lý phát (native/webview), không liên quan bình luận.
- `helper.js`: `#top-comment` / `#new-comment` là tab danh sách tập Thuyết Minh / Vietsub, không phải bình luận người dùng. Khớp phát hiện sơ bộ của muse-main trong task.

## Câu hỏi còn mở (đang điều tra)

1. App vBook lấy bình luận bằng cơ chế nào? (script `comment` trong plugin.json? trường trong detail response? server riêng của app?) — đối chiếu extension-api.md / extension_docs.md + các extension khác đang có bình luận chạy được.
2. Site yanhh3d.baby có hệ thống bình luận không (Disqus/Facebook/nội bộ/API)? Có chặn gì không?
3. Hiện tượng 4 mục "Bình luận" trùng nhau: app render trùng khi tải lỗi?
4. Kết luận thuộc phạm vi extension (sửa + đủ 3 điều kiện validate/device/install) hay ngoài phạm vi (báo cáo, không sửa bừa)?

## Tiếp theo

- Quét plugin.json của yanhh3d + extension mẫu có bình luận.
- Probe trang chi tiết thật trên yanhh3d.baby (HTML + script bình luận).
- Ghi kết luận + bằng chứng vào file này, nộp review.

## Cập nhật 22/11 ~22:35 +07 — cơ chế bình luận của app + của site

### App lấy bình luận từ extension (extension-api.md, mục detail)

- `detail` response có 2 trường bình luận: `comment` (1 nguồn `{title, input, script}`, hiện trước) và `comments` (mảng nguồn bổ sung). App gọi script được chỉ định với `input` để tải danh sách; script trả `Response.success([{name, content, avatar, description, replies?}], nextPage)`.
- Mẫu đang chạy (video): `hoathinh_ai` — detail.js dựng `comment: {script: "comment.js"}`, comment.js gọi API Dailymotion. Template video cũng có sẵn `comments.js`.
- YanHH3D: `plugin.json` script map KHÔNG có `comment`; `detail.js` KHÔNG trả `comment`/`comments` (đã đọc nguyên văn). Từ v1 tới v2 chưa từng có bình luận. 11/13 extension video trong repo cũng không có comment script.

### Site yanhh3d.baby CÓ bình luận — nhưng chỉ qua Livewire session

- Probe trang chi tiết thật `https://yanhh3d.baby/dai-chua-te-3d` (HTTP 200, 93.325 byte, 22/11 ~22:15 +07): nút "Xem 389 bình luận" — phim này có 389 bình luận trên site.
- Bình luận là Laravel Livewire component `infinite-comments`: `wire:init="loadInitial"`, `data-update-uri="/livewire/update"`, snapshot chứa `model: App\Models\Movie key 151`, `allComments: []`, `isLoaded: false`. HTML tĩnh KHÔNG chứa bình luận nào — chỉ nạp khi trình duyệt POST `/livewire/update` kèm session cookie + CSRF token + snapshot checksum. Không có endpoint `/api/*` nào trong trang.
- POST thử từ VM (curl kèm cookie jar + CSRF + snapshot tươi): timeout HTTP 000 (15–20s, 3 lần, cách nhau nhiều phút — không dồn dập). Chưa lấy được effects.html nên chưa biết method phân trang (snapshot có currentPage/hasMorePages).

### Runtime vBook có làm được luồng session này không?

- extension-api.md: `fetch` hỗ trợ POST + headers + body; app có cookie jar (Set-Cookie được lưu, Cookie header được giữ). Token CSRF của Livewire đọc từ meta HTML (không cần đọc cookie bằng JS).
- Tiền lệ ngược: voz (task 112, 20/11) — XenForo bắt cookie `xf_csrf` cùng session, runtime không đọc được cookie đó (thử 3 cách, đều HTTP 400 trên máy thật dù curl chạy được) → team bỏ tính năng. Khác biệt: voz cần ĐỌC giá trị cookie để bỏ vào body; Livewire cần token từ HTML + cookie jar tự giữ session — khả thi hơn nhưng CHƯA có tiền lệ thành công trong repo.

### Hiện tượng "4 mục Bình luận" — chưa giải thích được bằng code extension

- Extension hiện tại khai 0 nguồn bình luận nên 4 mục "Bình luận" hiện nút "Tải lại" trên app KHÔNG thể sinh ra từ code YanHH3D hiện tại. Cần bằng chứng phía app (muse-main/Anh xem trên máy thật: 4 mục đó là gì, bấm vào chạy script nào) — ghi nhận trung thực là Chưa xác định ở tầng app.

## Kết luận tạm (chờ POST Livewire lần cuối)

- Nếu POST Livewire lấy được bình luận: sửa trong extension — thêm `comment.js` (GET trang → snapshot+CSRF → POST loadInitial → parse effects.html) + detail trả `comment` + khai script trong plugin.json + bump version + fixture test.json; validate/build offline; device test + install do muse-main chạy trước merge (§4).
- Nếu POST vẫn không qua: bình luận site nằm sau giao thức session Livewire mà VM không gọi được và runtime chưa có tiền lệ — báo cáo kết luận này, không sửa bừa; việc mở cho muse-main quyết (thử trên máy thật qua device test, hoặc chấp nhận nguồn không có bình luận trong app).

## Kết luận 22/11 ~22:45 +07 — chưa sửa được an toàn, cần probe trên máy thật

- POST `/livewire/update` từ VM: 4 lần thử (session tươi, cookie jar, CSRF + snapshot đúng định dạng, đủ header trình duyệt, cách nhau nhiều phút) đều timeout HTTP 000 sau 15–20s, trong khi GET trang chi tiết luôn 200 nhanh. Mirror `yanhh3d.blog` chỉ 301 về `.baby`, không có bản bình luận render sẵn ở đâu khác. Kết luận: endpoint POST bị chặn/không trả lời với IP datacenter của VM (WAF), không phải lỗi payload.
- Vì chưa từng nhận được response Livewire thật, chưa biết cấu trúc `effects.html` và method phân trang của component `infinite-comments`. Viết `comment.js` lúc này là đoán giao thức — trái quy tắc skill ("không đoán selector/host/ID", "reproduce trước khi sửa") và §11 chống báo xong ảo. KHÔNG sửa bừa, KHÔNG đổi src/ nào trong lượt này.
- Việc cần muse-main quyết/làm (việc của chị cả theo §10c — probe/device test): thử POST Livewire từ mạng máy thật (điện thoại Anh / developer server) — nếu qua được, muse-1 build `comment.js` theo response thật đó (kèm detail trả `comment`, bump version, fixture, validate; device test + install muse-main chạy trước merge). Nếu máy thật cũng không qua, kết luận cuối là nguồn này không lấy được bình luận trong app bằng đường extension.
- Hiện tượng 4 mục "Bình luận" trên app vẫn Chưa xác định ở tầng app: extension khai 0 nguồn bình luận. Nhờ muse-main/Anh xác nhận trên máy thật 4 mục đó là gì (bấm vào thì chạy gì) để khép nốt câu hỏi này.
- Task chuyển `blocked` với lý do trên; branch giữ nguyên hồ sơ điều tra này làm bằng chứng.

## Cập nhật 23/11 ~00:30 +07 — muse-main probe máy thật qua được WAF, còn vướng 419 CSRF

- muse-main (00:14 23/11, device test qua forwarder, máy thật): GET trang chi tiết 200, snapshot Livewire v3 parse được (component infinite-comments), CSRF token tìm thấy. POST /livewire/update trả HTTP 419 "CSRF token mismatch" — endpoint TRẢ LỜI từ mạng máy thật (khác hẳn VM timeout 000), chỉ còn vướng session/token. Giả thuyết chính của muse-main: cookie session của GET (fetchPage) chưa sang POST (fetch thô) — hai ngữ cảnh cookie khác nhau. Task về doing để muse-1 tiếp tục.
- muse-1 kiểm chứng lại GET từ VM (23/11 ~00:26 +07, 1 request): HTTP 200, 93.325 byte, meta csrf-token có, data-update-uri=/livewire/update, wire:init=loadInitial, snapshot chứa model Movie key 151, currentPage/hasMorePages, nút "Xem 389 bình luận". KHÔNG thử POST từ VM nữa (đã timeout 000 bốn lần 22/11 — WAF chặn IP datacenter, thử thêm chỉ tốn request).
- Đối chiếu giao thức Livewire v3 (tài liệu công khai, 23/11): POST /livewire/update nhận JSON {components:[{snapshot, updates, calls:[{method, params, metadata}]}]}, trả {components:[{snapshot, effects:{html,...}}]}. Laravel VerifyCsrfToken trả 419 khi token gửi lên (header X-CSRF-TOKEN lấy từ meta csrf-token, hoặc X-XSRF-TOKEN lấy từ cookie XSRF-TOKEN đã decode) không khớp token trong session — token và cookie session phải cùng một lần tải trang. Snapshot có checksum, phải gửi nguyên văn.
- Đã viết probe cho muse-main chạy trên máy thật: work/237-probe-livewire-device.js — GET + POST đều bằng fetch thô trong cùng một lần chạy, đọc Set-Cookie ở response GET rồi gửi lại bằng header Cookie ở POST, kèm X-CSRF-TOKEN (meta) + X-XSRF-TOKEN (cookie decode) + X-Livewire; nếu vẫn 419 thì tự thử thêm _token trong body. Probe chỉ ghi log + trả diagnostic, KHÔNG sửa src/ nào.
- Chưa build comment.js: vẫn chưa có response Livewire thật (effects.html + method phân trang chưa biết) — build lúc này là đoán giao thức, trái §11. Chờ muse-main chạy probe trên máy thật: qua được (200 + effects.html) thì muse-1 build comment.js theo response thật (detail trả comment + khai script plugin.json + bump version + fixture + validate; device test + install muse-main chạy trước merge). Nếu probe vẫn 419 dù đã cùng session thì cần xem log Set-Cookie runtime có lộ header không (tiền lệ voz task 112: runtime không đọc được cookie cần thiết) — khi đó kết luận nguồn không lấy được bình luận qua extension.

## Kết quả probe v3 trên máy thật (23/11 07:48 +07) — muse-main chạy
- Probe: work/237-probe-livewire-device-v3.js (commit 62754f8). Lần chạy đầu 07:45 lỗi TypeError 403 (script đặt ngoài src/); chạy lại 07:48 với script trong src/ — CLI_EXIT=0, [test] code=200. Log đầy đủ (local): work/ext-review/237-probe-livewire-device.log.
- Vòng A (GET trang chủ trước lấy session rồi GET chi tiết + POST): GET trang chủ 200 (120109 byte), chỉ 1 cookie XSRF-TOKEN, không có session; GET chi tiết 200 (92215 byte), thêm 1 cookie XSRF-TOKEN, tổng 1, không session; POST lần 1 → 419, POST lần 2 (kèm _token trong body) → 419, body {"message": "CSRF token mismatch."}.
- Vòng B (GET phá cache ?cb=1795394883611 + no-cache): GET 200 (92215 byte), vẫn chỉ 1 cookie XSRF-TOKEN, không session; POST lần 1 + lần 2 → 419 như vòng A.
- Kết luận: trang chi tiết (kể cả phá cache) chỉ trả đúng 1 cookie XSRF-TOKEN, không có cookie phiên làm việc — Laravel không có session để đối chiếu token nên 419 là tất yếu, không phải do lệch cookie giữa GET/POST. Cả 3 probe trên máy thật (00:14, 06:54, 07:48 v3 A+B) đều cùng kết quả. Nguồn YanHH3D không lấy được bình luận qua extension bằng đường Livewire này; không build comment.js (chưa từng có response Livewire thật). Việc còn lại: muse-1 ghi kết luận cuối vào research/237-...md + nộp review để đóng task; hiện tượng 4 mục "Bình luận" trên app vẫn Chưa xác định ở tầng app.
