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
