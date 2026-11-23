# Task 237 — Điều tra lỗi bình luận chỉ hỏng ở YanHH3D

- Ngày: 22/11/2026, muse-1 (Ú). Branch: `feature/237-dieu-tra-sua-loi-binh-luan-chi-hong-o-yanhh3d`.
- Hiện tượng (Anh báo 21:42 22/11): YanHH3D xem phim OK nhưng cả 4 mục Bình luận
  trên trang chi tiết đều hiện nút "Tải lại"; 21:48 Anh xác nhận chỉ bị ở
  YanHH3D, nguồn khác bình luận bình thường.

## Kết luận điều tra (phần đã kiểm chứng)

1. **Extension YanHH3D chưa từng khai báo nguồn bình luận.**
   - `detail.js` (v1 commit 171c666 và v2 commit 385884b trên main) trả về
     name/author/cover/description/detail/url/type/format/ongoing/genres/suggests
     — KHÔNG có `comment`/`comments`. Kiểm chứng bằng `git log -p` toàn bộ lịch
     sử file: không lần nào có chữ "comment".
   - `plugin.json` script map không có `comment.js`/`comments.js`, thư mục
     `src/` cũng không có file bình luận nào. Các match "comment" duy nhất là
     selector `#top-comment`/`#new-comment` trong track.js (tab tập TM/VS).
   - Theo contract (extension-api.md mục Detail fields), app chỉ chạy script
     bình luận khi detail khai báo `comment`/`comments` dạng
     `{title, input, script}`. YanHH3D không khai báo → app không có script
     nào để tải bình luận cho nguồn này. (Việc app vẫn hiện 4 mục lỗi + nút
     Tải lại là hành vi phía app khi thiếu nguồn bình luận — không kiểm chứng
     được từ repo extension; ghi nhận hiện tượng 4 mục trùng nhau đúng như
     task lưu ý, có thể app render trùng khi tải lỗi.)
   - Đối chiếu: trong 13 nguồn video, chỉ `hoathinh_ai` và `hoathinh_ai_yt`
     khai báo `comment: {title:"Bình luận", input, script:"comment.js"}` —
     khớp với việc Anh thấy nguồn khác bình luận bình thường.

2. **Site yanhh3d.baby CÓ hệ thống bình luận, tải bằng Laravel Livewire.**
   - Trang chi tiết (kiểm chứng live 22/11: GET https://yanhh3d.baby/tien-nghich
     → 200) có nút "Xem 5637 bình luận"; bấm vào mới hiện danh sách.
   - Component Livewire tên `infinite-comments`, snapshot nhúng sẵn trong HTML
     (`wire:snapshot`, model `App\Models\Movie` key=157 cho Tiên Nghịch),
     `wire:init="loadInitial"` — tức khi component khởi tạo, nó gọi method
     `loadInitial` qua POST `/livewire/update` kèm snapshot + checksum +
     CSRF token (`csrf-token` meta) + cookie phiên. Phân trang dùng
     `currentPage`/`hasMorePages` trong snapshot (nạp thêm kiểu infinite scroll).
   - Đọc bình luận không cần đăng nhập (chỉ đăng bài mới cần: trang hiện
     "Đăng nhập để bình luận").

## Hướng sửa (trong phạm vi extension — chưa làm, chờ kiểm chứng nốt)

Thêm `comment.js` + khai báo trong `detail.js`:
`comment: { title: "Bình luận", input: <url trang phim>, script: "comment.js" }`.
`comment.js` sẽ: (1) fetch trang phim lấy cookie + CSRF + snapshot;
(2) POST `/livewire/update` gọi `loadInitial` (và nạp thêm trang sau nếu có);
(3) parse HTML bình luận trong response thành `{name, content, avatar, description}`.

**Chưa kiểm chứng được (cần probe POST thật):** response thật của
`/livewire/update` (cấu trúc HTML bình luận để viết selector), tên method nạp
trang tiếp theo, và việc runtime vBook có giữ cookie giữa 2 request trong cùng
một script hay không. Lượt probe POST tối 22/11 bị hết hạn chờ duyệt nên chưa
chạy — không đoán bừa các điểm này.

## Trạng thái

- Đã claim 237 (hết hạn 23:58 22/11), branch đã tạo, báo cáo này là WIP đầu tiên.
- Chờ: probe POST `/livewire/update` được duyệt → viết `comment.js` → kiểm
  chứng đủ 3 điều kiện (validate PASS + device test + install do muse-main
  chạy trên điện thoại Anh) → nộp review. Không tạo task mới.

## Kết luận cuối (23/11/2026, muse-1) — nguồn không lấy được bình luận qua extension

Phần "Hướng sửa" ở trên KHÔNG thực hiện được. Bằng chứng probe POST thật
(chi tiết đầy đủ trong `work/237-yanhh3d-comment-investigation.md` trên cùng
branch):

- **Từ VM (22/11 tối):** POST `/livewire/update` timeout HTTP 000 cả 4 lần
  thử (session tươi, cookie jar, CSRF + snapshot đúng định dạng, cách nhau
  nhiều phút), trong khi GET trang chi tiết luôn 200 nhanh. Endpoint không
  trả lời với IP datacenter của VM.
- **Probe trên máy thật lần 1 (00:14 23/11, muse-main chạy qua forwarder):**
  GET trang chi tiết 200, snapshot Livewire v3 parse được (component
  `infinite-comments`), CSRF token tìm thấy. POST `/livewire/update` trả
  HTTP 419 `{"message": "CSRF token mismatch."}` — endpoint có trả lời từ
  mạng máy thật, chỉ vướng session/token.
- **Probe trên máy thật lần 2 (06:54 23/11, probe commit ec631f1 — GET+POST
  đều fetch thô cùng session):** GET 200 (92.215 byte), snapshot +
  csrf-token + XSRF-TOKEN đều có; POST `loadInitial` vẫn 419 cả 2 lần (kể
  cả kèm `_token` trong body). Chẩn đoán: GET chỉ trả đúng 1 cookie là
  XSRF-TOKEN, KHÔNG có cookie session nào — Laravel không có session để đối
  chiếu token nên 419 là tất yếu, không phải do lệch cookie giữa GET/POST.
- **Probe trên máy thật lần 3 — v3 (07:48 23/11, probe commit 62754f8, kết
  quả commit 79d094c):** vòng A (GET trang chủ trước lấy session rồi GET
  chi tiết + POST): GET trang chủ 200 (120.109 byte) chỉ 1 cookie
  XSRF-TOKEN, không session; GET chi tiết 200 (92.215 byte) vẫn tổng 1
  cookie, không session; POST lần 1 → 419, lần 2 kèm `_token` → 419. Vòng B
  (GET phá cache `?cb=...` + no-cache): GET 200, vẫn chỉ 1 cookie
  XSRF-TOKEN, không session; POST lần 1 + lần 2 → 419 như vòng A.

**Kết luận cuối:**

1. Trang chi tiết yanhh3d.baby (kể cả GET trang chủ trước, kể cả phá cache)
   chỉ trả đúng 1 cookie XSRF-TOKEN, không có cookie phiên làm việc. Không
   có session thì Laravel VerifyCsrfToken luôn trả 419 — cả 3 probe trên
   máy thật (00:14, 06:54, 07:48 v3 A+B) đều cùng kết quả.
2. Nguồn YanHH3D **không lấy được bình luận qua extension** bằng đường
   Livewire này. Task này KHÔNG build `comment.js` và KHÔNG sửa file nào
   trong `src/` — chưa từng nhận được response Livewire thật
   (`effects.html` + method phân trang chưa biết), build lúc này là đoán
   giao thức, trái PROTOCOL §11.
3. Hiện tượng 4 mục "Bình luận" trên app: vẫn **Chưa xác định** ở tầng app
   (extension khai 0 nguồn bình luận nên 4 mục đó không thể sinh ra từ code
   YanHH3D hiện tại; cần xác nhận trên máy thật 4 mục đó là gì nếu muốn
   khép nốt câu hỏi này — ngoài phạm vi repo extension).
4. Không tạo task mới (đúng yêu cầu task). Branch này chỉ chứa hồ sơ điều
   tra (`research/237-...md`, `work/237-...md`, 2 file probe) làm bằng
   chứng; nộp review để muse-main đóng task.
